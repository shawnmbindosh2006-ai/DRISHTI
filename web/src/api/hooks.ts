import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { CAMERA, CONTRACT_ROUTES } from "../data/network";
import { useStore } from "../state/store";
import { liveApi } from "./live";
import { sampleApi } from "./sample";
import type { CorridorRequest, DataMode, MargDrishtiApi, ReviewRequest, TimelineFrame } from "./types";

export const apiFor = (m: DataMode): MargDrishtiApi => (m === "live" ? liveApi : sampleApi);
export const useApi = () => apiFor(useStore((s) => s.mode));

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function buildRequest(scenario: ReviewRequest["scenario"], density: number): ReviewRequest {
  return {
    camera: CAMERA.id,
    scenario,
    density: Math.round(density * 100) / 100,
    age_seconds: 0,
    segment: CAMERA.segment,
    routes: CONTRACT_ROUTES,
  };
}

/** POST /v1/review for the current simulation input. Obsolete requests are aborted by TanStack Query. */
export function useReview() {
  const mode = useStore((s) => s.mode);
  const scenario = useStore((s) => s.scenario);
  const density = useDebounced(useStore((s) => s.density), 90);
  const api = apiFor(mode);
  const req = buildRequest(scenario, density);
  const q = useQuery({
    queryKey: ["review", mode, req.scenario, req.density],
    queryFn: ({ signal }) => api.review(req, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    gcTime: 120_000,
    retry: mode === "live" ? 1 : 0,
  });

  return { ...q, request: req };
}

/** Side effects for the dispatcher view. Call exactly once per page. */
export function useReviewLog(q: ReturnType<typeof useReview>) {
  // Log status transitions once per change of decision.
  const setLast = useStore((s) => s.setLastReview);
  const log = useStore((s) => s.log);
  const prev = useRef<string>("");
  useEffect(() => {
    const d = q.data;
    if (!d || q.isPlaceholderData) return;
    setLast(d);
    const sig = `${d.status}|${d.action}|${d.reason}`;
    if (sig !== prev.current) {
      if (prev.current) {
        log({
          kind: d.status === "UNKNOWN" ? "camera" : "status",
          status: d.status,
          text:
            d.status === "UNKNOWN"
              ? `${d.camera}: no reading — ${d.reason}`
              : `${d.camera}: ${{ GREEN: "clear", AMBER: "reduced visibility", RED: "poor visibility", UNKNOWN: "no reading" }[d.status]}${d.affected.length ? ` · ${d.affected.join(", ")} on the foggy road` : ""}`,
        });
      }
      prev.current = sig;
    }
  }, [q.data, q.isPlaceholderData, setLast, log]);

  useEffect(() => {
    if (q.error) log({ kind: "error", text: `Review failed: ${(q.error as Error).message}` });
  }, [q.error, log]);

}

export function useHealth() {
  const mode = useStore((s) => s.mode);
  return useQuery({
    queryKey: ["health", mode],
    queryFn: ({ signal }) => apiFor(mode).health(signal),
    refetchInterval: mode === "live" ? 10_000 : false,
    retry: 0,
  });
}

/** POST /v1/corridor for the whole watched corridor at a given inspection budget. */
export function useCorridor(req: CorridorRequest) {
  const mode = useStore((s) => s.mode);
  return useQuery({
    queryKey: ["corridor", mode, req.budget, JSON.stringify(req.cameras)],
    queryFn: ({ signal }) => apiFor(mode).corridor(req, signal),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: mode === "live" ? 1 : 0,
  });
}

export function useTimeline(frames: TimelineFrame[]) {
  const mode = useStore((s) => s.mode);
  return useQuery({
    queryKey: ["timeline", mode, JSON.stringify(frames)],
    queryFn: ({ signal }) => apiFor(mode).timeline(frames, signal),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: 0,
  });
}
