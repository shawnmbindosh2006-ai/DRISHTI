import clsx from "clsx";
import { Pause, Play, Search, SkipBack } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTimeline } from "../api/hooks";
import { TIMELINE_PRESETS, type TimelinePresetKey } from "../api/sample";
import type { TimelineFrame } from "../api/types";
import { PHASE_META, reasonText } from "../lib/status";
import { useStore } from "../state/store";
import { Section, Skeleton, StatusBadge } from "./ui";

const PRESET_FRAMES: Record<TimelinePresetKey, TimelineFrame[]> = {
  contract: [0.1, 0.65, 0.85, "blocked", 0.1, 0.1, 0.1],
  dense_morning: [0.05, 0.15, 0.35, 0.6, 0.8, 0.9, 0.9, 0.85, 0.6, 0.35, 0.15, 0.1, 0.05, 0.05],
  obstruction: [0.1, 0.7, 0.85, "blocked", "blocked", 0.85, 0.6, 0.25, 0.1, 0.1, 0.05],
  sudden: [0.05, 0.05, 0.1, 0.9, 0.95, 0.9, 0.85, 0.85],
  stale: [0.1, 0.55, "stale", "stale", 0.6, 0.85, 0.85],
};

const frameLabel = (f: TimelineFrame) => (typeof f === "number" ? `fog ${f.toFixed(2)}` : f);

export function TimelinePanel() {
  const [preset, setPreset] = useState<TimelinePresetKey>("obstruction");
  const frames = PRESET_FRAMES[preset];
  const q = useTimeline(frames);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const setScenario = useStore((s) => s.setScenario);
  const setTab = useStore((s) => s.setTab);
  const points = q.data?.points ?? [];

  useEffect(() => setCursor(0), [preset]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setCursor((c) => {
        if (c >= frames.length - 1) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, 900);
    return () => clearInterval(t);
  }, [playing, frames.length]);

  const data = useMemo(
    () =>
      points.map((p) => ({
        i: p.index,
        near: p.retention[0] ?? null,
        mid: p.retention[1] ?? null,
        far: p.retention[2] ?? null,
      })),
    [points],
  );
  const cur = points[Math.min(cursor, points.length - 1)];
  const onset = points.find((p) => p.phase === "FIRST_SIGNAL")?.index;
  const sustained = points.find((p) => p.phase === "SUSTAINED")?.index;

  const inspect = () => {
    const f = frames[cursor];
    if (typeof f === "number") setScenario("fog", f, null);
    else setScenario(f, 0, null);
    setTab("camera");
  };

  return (
    <div>
      <Section title="Temporal analysis · POST /v1/timeline" right={<span className="font-mono text-[10px] text-fg-3">diagnostic only</span>}>
        <label className="sr-only" htmlFor="tl-preset">
          Sequence
        </label>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TIMELINE_PRESETS) as TimelinePresetKey[]).map((k) => (
            <button
              key={k}
              onClick={() => setPreset(k)}
              aria-pressed={preset === k}
              className={clsx(
                "rounded border px-2 py-1 text-[11.5px]",
                preset === k ? "border-ice/60 bg-ice/10 text-fg" : "border-line text-fg-3 hover:text-fg-2",
              )}
            >
              {TIMELINE_PRESETS[k]}
            </button>
          ))}
        </div>
        <p className="mt-2 font-mono text-[10.5px] leading-relaxed text-fg-3">
          frames: [{frames.map((f) => (typeof f === "number" ? f : `"${f}"`)).join(", ")}]
        </p>
      </Section>

      <div className="border-b border-line px-2 pt-3 pb-1">
        {q.isLoading ? (
          <Skeleton className="mx-2 h-44" />
        ) : q.isError ? (
          <p className="px-2 py-6 text-[12px] text-crit">Timeline request failed: {(q.error as Error).message}</p>
        ) : (
          <div className="h-48" aria-label="Contrast retention over samples, with phases shaded">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: -18 }}>
                {points.map((p) => (
                  <ReferenceArea
                    key={p.index}
                    x1={p.index - 0.5}
                    x2={p.index + 0.5}
                    y1={0}
                    y2={1}
                    fill={PHASE_META[p.phase].color}
                    fillOpacity={p.phase === "MONITOR" ? 0.03 : 0.12}
                    stroke="none"
                    ifOverflow="hidden"
                  />
                ))}
                <CartesianGrid stroke="#1c2c40" vertical={false} />
                <XAxis dataKey="i" type="number" domain={[-0.5, Math.max(0, points.length - 0.5)]} ticks={points.map((p) => p.index)} tick={{ fill: "#64748b", fontSize: 10 }} stroke="#1c2c40" />
                <YAxis domain={[0, 1]} ticks={[0, 0.5, 1]} tickFormatter={(v) => `${v * 100}%`} tick={{ fill: "#64748b", fontSize: 10 }} stroke="#1c2c40" />
                <Tooltip
                  contentStyle={{ background: "#050a12", border: "1px solid #2a405a", fontSize: 11 }}
                  labelFormatter={(l) => `Sample ${l} · ${frameLabel(frames[Number(l)])}`}
                  formatter={(v) => (v == null ? "no evidence" : `${Math.round(Number(v) * 100)}%`)}
                />
                <ReferenceLine x={cursor} stroke="#56D9F5" strokeWidth={1.5} />
                <Line dataKey="near" stroke="#94a3b8" strokeWidth={1} dot={false} connectNulls={false} isAnimationActive={false} name="Near" />
                <Line dataKey="mid" stroke="#56D9F5" strokeOpacity={0.6} strokeWidth={1.2} dot={false} connectNulls={false} isAnimationActive={false} name="Middle" />
                <Line dataKey="far" stroke="#F1F5F9" strokeWidth={2} dot={{ r: 2.5, fill: "#F1F5F9" }} connectNulls={false} isAnimationActive={false} name="Far" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="flex gap-1 px-2 pb-2" aria-hidden>
          {points.map((p) => (
            <div
              key={p.index}
              className={clsx("h-1.5 flex-1 rounded-sm", p.phase === "VERIFY_CAMERA" && "hatch")}
              style={{ background: p.phase === "VERIFY_CAMERA" ? undefined : PHASE_META[p.phase].color, opacity: p.index === cursor ? 1 : 0.55 }}
              title={PHASE_META[p.phase].label}
            />
          ))}
        </div>
      </div>

      <Section title="Playback">
        <div className="flex items-center gap-2">
          <button onClick={() => setCursor(0)} className="grid size-8 place-items-center rounded border border-line text-fg-2 hover:text-fg" aria-label="Back to start">
            <SkipBack size={13} />
          </button>
          <button
            onClick={() => {
              if (cursor >= frames.length - 1) setCursor(0);
              setPlaying(!playing);
            }}
            className="grid size-8 place-items-center rounded bg-ice text-ink-900"
            aria-label={playing ? "Pause playback" : "Play timeline"}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <input
            type="range"
            className="range flex-1"
            min={0}
            max={Math.max(0, frames.length - 1)}
            step={1}
            value={cursor}
            onChange={(e) => setCursor(+e.target.value)}
            aria-label="Timeline sample"
            aria-valuetext={`Sample ${cursor}, ${frameLabel(frames[cursor])}`}
          />
          <span className="w-10 text-right font-mono text-[11px] text-fg-3 tnum">
            {cursor + 1}/{frames.length}
          </span>
        </div>
        {cur && (
          <div className="mt-3 rounded-md border border-line bg-ink-850 p-3">
            <div className="flex items-center gap-2">
              <StatusBadge status={cur.status} size="sm" />
              <span className="rounded px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ color: PHASE_META[cur.phase].color, background: "rgba(255,255,255,0.04)" }}>
                {PHASE_META[cur.phase].label.toUpperCase()}
              </span>
              <span className="ml-auto font-mono text-[10.5px] text-fg-3">{frameLabel(frames[cursor])}</span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-fg-2">{PHASE_META[cur.phase].desc}</p>
            <div className="mt-2 flex items-center justify-between text-[11.5px]">
              <span className="text-fg-3">{reasonText(cur.reason)}</span>
              <span className={clsx("font-mono", cur.review_latched ? "text-crit" : "text-fg-3")}>
                {cur.review_latched ? "● warning latched" : "○ not latched"}
              </span>
            </div>
            <button onClick={inspect} className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-ice hover:underline">
              <Search size={12} /> Inspect this frame with /v1/review
            </button>
          </div>
        )}
      </Section>
      <Section title="Reading" className="border-b-0">
        <ul className="space-y-1.5 text-[12px] leading-relaxed text-fg-2">
          <li>
            <span className="text-fg-3">Onset:</span> {onset !== undefined ? `sample ${onset}` : "none in this sequence"}
            {sustained !== undefined && <> · <span className="text-fg-3">sustained from</span> sample {sustained}</>}
          </li>
          <li>Missing evidence shows as a gap and hatched phase; it interrupts the streak but never clears a latched warning.</li>
          <li>Three consecutive low-attenuation samples are required before the marker resets. The timeline never authorizes dispatch.</li>
        </ul>
      </Section>
    </div>
  );
}
