import {
  ApiError,
  type ApproveRequest,
  type ApproveResponse,
  type MargDrishtiApi,
  type Health,
  type ReviewRequest,
  type ReviewResponse,
  type CorridorRequest,
  type CorridorResponse,
  type TimelineFrame,
  type TimelineResponse,
} from "./types";

export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://127.0.0.1:8765";

async function call<T>(path: string, init: RequestInit, validate: (v: unknown) => v is T): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...init,
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new ApiError("Request cancelled", "aborted");
    throw new ApiError(`Backend unreachable at ${API_URL}`, "network");
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* fall through */
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error ?? `HTTP ${res.status}`;
    throw new ApiError(msg, "http", res.status);
  }
  if (!validate(body)) throw new ApiError("Response does not match contract.json", "invalid");
  return body;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isReview = (v: unknown): v is ReviewResponse =>
  isObj(v) && typeof v.incident === "string" && typeof v.status === "string" && Array.isArray(v.trace) &&
  Array.isArray(v.affected) && typeof v.action === "string";
const isApprove = (v: unknown): v is ApproveResponse =>
  isObj(v) && typeof v.message === "string" && typeof v.hindi === "string" && Array.isArray(v.affected);
const isTimeline = (v: unknown): v is TimelineResponse => isObj(v) && Array.isArray(v.points);
const isCorridor = (v: unknown): v is CorridorResponse => isObj(v) && isObj(v.segments) && isObj(v.plan) && isObj(v.expanded_plan);
const isHealth = (v: unknown): v is Health => isObj(v) && typeof v.ready === "boolean";

export const liveApi: MargDrishtiApi = {
  mode: "live",
  health: (signal) => call("/health", { signal }, isHealth),
  review: (req: ReviewRequest, signal) =>
    call("/v1/review", { method: "POST", body: JSON.stringify(req), signal }, isReview),
  approve: (req: ApproveRequest, signal) =>
    call("/v1/approve", { method: "POST", body: JSON.stringify(req), signal }, isApprove),
  timeline: (frames: TimelineFrame[], signal) =>
    call("/v1/timeline", { method: "POST", body: JSON.stringify({ frames }), signal }, isTimeline),
  corridor: (req: CorridorRequest, signal) =>
    call("/v1/corridor", { method: "POST", body: JSON.stringify(req), signal }, isCorridor),
};
