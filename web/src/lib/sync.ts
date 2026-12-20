/**
 * Keeps a separately opened parent tab (#/parent) in step with the dispatcher
 * tab. Same-browser only (BroadcastChannel); nothing leaves the device.
 */
import { useEffect } from "react";
import { useStore } from "../state/store";

const CH = "margdrishti-sync-v1";

export function useBroadcastDispatcher() {
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CH);
    const send = () => {
      const s = useStore.getState();
      ch.postMessage({
        approval: s.approval,
        simMinutes: s.simMinutes,
        review: s.lastReview ? { status: s.lastReview.status, affected: s.lastReview.affected, action: s.lastReview.action } : null,
        mode: s.mode,
      });
    };
    const unsub = useStore.subscribe((s, p) => {
      if (s.approval !== p.approval || s.lastReview !== p.lastReview || Math.floor(s.simMinutes) !== Math.floor(p.simMinutes)) send();
    });
    ch.onmessage = (e) => e.data === "hello" && send();
    return () => {
      unsub();
      ch.close();
    };
  }, []);
}

export function useBroadcastParent() {
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CH);
    ch.onmessage = (e) => {
      const d = e.data;
      if (!d || typeof d !== "object") return;
      const s = useStore.getState();
      useStore.setState({
        approval: d.approval ?? s.approval,
        simMinutes: d.simMinutes ?? s.simMinutes,
        playing: false,
        mode: d.mode ?? s.mode,
        lastReview: d.review ? ({ ...(s.lastReview ?? {}), ...d.review } as typeof s.lastReview) : s.lastReview,
      });
    };
    ch.postMessage("hello");
    return () => ch.close();
  }, []);
}
