/**
 * SAMPLE mode: replays outputs recorded from the real backend
 * (web/scripts/record_fixtures.py runs dispatch.review and timeline.timeline).
 * Densities snap to the nearest recorded value, and the snapped value is
 * returned as `sampleDensity` so the UI can disclose it.
 *
 * Incident bookkeeping (expiry, eligibility, conflicting delays) mirrors
 * dispatch.approve so the approval flow behaves the same as the server.
 * Nothing here is sent anywhere.
 */
import {
  ApiError,
  type ApproveResponse,
  type MargDrishtiApi,
  type Phase,
  type ReviewResponse,
  type Scenario,
  type Status,
  type CorridorRequest,
  type CorridorResponse,
  type TimelineFrame,
  type TimelinePoint,
  type TimelineResponse,
} from "./types";

type Recorded = Omit<ReviewResponse, "incident" | "expires" | "reference" | "depth">;
const cache = new Map<string, Promise<unknown>>();
const base = import.meta.env.BASE_URL;

function load<T>(name: string): Promise<T> {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(`${base}sample/${name}.json`).then((r) => {
        if (!r.ok) throw new ApiError(`Missing sample ${name}`, "http", r.status);
        return r.json();
      }),
    );
  }
  return cache.get(name) as Promise<T>;
}

export const loadStatics = () => load<{ reference: string; depth: string }>("static");

function nearest(keys: string[], d: number): string {
  return keys.reduce((a, b) => (Math.abs(+b - d) < Math.abs(+a - d) ? b : a));
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new ApiError("Request cancelled", "aborted"));
    });
  });

const rows = new Map<string, { action: string; expires: number; affected: string[]; delay?: number }>();

function hex32() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

interface TimelineData {
  single: Record<string, { status: Status; retention: TimelinePoint["retention"]; reason: string }>;
  presets: Record<string, { frames: TimelineFrame[]; response: TimelineResponse }>;
}

export const sampleApi: MargDrishtiApi = {
  mode: "sample",
  async health() {
    return { ready: true, mode: "sample" };
  },
  async review(req, signal) {
    const [table, statics] = await Promise.all([
      load<Record<string, Recorded>>(`review-${req.scenario}`),
      loadStatics(),
    ]);
    await sleep(140, signal);
    const key = nearest(Object.keys(table), req.density);
    const rec = table[key];
    // trace_routes depends on the request's routes; recompute exactly as dispatch.py does
    const matches = req.routes.filter((r) => r.segments.includes(req.segment));
    const trace = rec.trace.map((s) =>
      s.tool === "trace_routes" && !("skipped" in s.result)
        ? { ...s, result: { buses: matches.map((m) => m.id), stop_visits: matches.reduce((n, m) => n + m.stops.length, 0) } }
        : s,
    ) as ReviewResponse["trace"];
    const incident = hex32();
    const expires = Math.floor(Date.now() / 1000) + 300;
    rows.set(incident, { action: rec.action, expires, affected: rec.affected });
    return {
      ...rec,
      trace,
      incident,
      expires,
      reference: statics.reference,
      depth: statics.depth,
      sampleDensity: +key,
    };
  },
  async approve(req, signal) {
    await sleep(380, signal);
    if (!/^[a-f0-9]{32}$/.test(req.incident)) throw new ApiError("Invalid incident", "http", 400);
    if (!Number.isInteger(req.delay_minutes) || req.delay_minutes < 1 || req.delay_minutes > 120)
      throw new ApiError("Use whole minutes", "http", 400);
    const row = rows.get(req.incident);
    if (!row || row.expires <= Date.now() / 1000) throw new ApiError("Missing or expired incident", "http", 400);
    if (row.action !== "REQUEST_REVIEW" || !row.affected.length)
      throw new ApiError("Not eligible for a delay preview", "http", 400);
    if ((row.delay ?? req.delay_minutes) !== req.delay_minutes)
      throw new ApiError("Already reviewed with a different delay", "http", 400);
    row.delay = req.delay_minutes;
    const d = req.delay_minutes;
    const out: ApproveResponse = {
      message: `Pickup delayed by ${d} minutes.`,
      hindi: `स्कूल बस ${d} मिनट देर से आएगी।`,
      affected: row.affected,
      delivery: "preview-only",
    };
    return out;
  },
  async timeline(frames, signal) {
    const data = await load<TimelineData>("timeline");
    await sleep(160, signal);
    if (frames.length < 1 || frames.length > 24) throw new ApiError("Expected 1 to 24 ordered samples", "http", 400);
    const preset = Object.values(data.presets).find((p) => JSON.stringify(p.frames) === JSON.stringify(frames));
    if (preset) return preset.response;
    // Same state machine as timeline.py, applied to recorded per-frame classifier output.
    const keys = Object.keys(data.single).filter((k) => !isNaN(+k));
    let active = false;
    let bad = 0;
    let good = 0;
    const points: TimelinePoint[] = frames.map((f, index) => {
      const s = typeof f === "number" ? data.single[nearest(keys, f)] : data.single[f];
      if (!s) throw new ApiError("Use density in [0,1], blocked, blur or stale", "http", 400);
      let phase: Phase;
      if (s.status === "UNKNOWN") {
        bad = good = 0;
        phase = "VERIFY_CAMERA";
      } else if (s.status === "GREEN") {
        bad = 0;
        good += 1;
        if (good >= 3) active = false;
        phase = active ? "RECOVERING" : "MONITOR";
      } else {
        good = 0;
        bad += 1;
        active = active || bad >= 2;
        phase = active ? "SUSTAINED" : "FIRST_SIGNAL";
      }
      return { index, status: s.status, phase, retention: s.retention, reason: s.reason, review_latched: active };
    });
    return { points, source: "synthetic", diagnostic_only: true, policy: { consecutive_alerts: 2, consecutive_clear: 3 } };
  },
  async corridor(req, signal) {
    const data = await load<CorridorData>("corridor");
    await sleep(200, signal);
    const key = JSON.stringify(req.cameras);
    for (const v of Object.values(data.variants)) {
      if (JSON.stringify(v.request.cameras) === key) return v.response;
    }
    const b = data.budgets[String(req.budget)];
    if (!b) throw new ApiError("Inspection budget must be 0 to 4", "http", 400);
    return b;
  },
};

interface CorridorData {
  request: CorridorRequest;
  budgets: Record<string, CorridorResponse>;
  variants: Record<string, { request: CorridorRequest; response: CorridorResponse }>;
}
export const loadCorridor = () => load<CorridorData>("corridor");

export const SAMPLE_SCENARIOS: Scenario[] = ["fog", "clear", "blocked", "blur", "stale", "partial", "glare"];
export const TIMELINE_PRESETS = {
  contract: "Contract example",
  dense_morning: "Dense morning",
  obstruction: "Obstruction mid-incident",
  sudden: "Sudden deterioration",
  stale: "Stale feed",
} as const;
export type TimelinePresetKey = keyof typeof TIMELINE_PRESETS;
export const loadTimelinePresets = () => load<TimelineData>("timeline").then((d) => d.presets);
