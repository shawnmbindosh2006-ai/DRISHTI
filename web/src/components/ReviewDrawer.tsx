import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Loader2, RefreshCw, Send, Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApi } from "../api/hooks";
import { ApiError, type ReviewResponse } from "../api/types";
import { BUSES, STOPS, fmtTime } from "../data/network";
import { STATUS_META } from "../lib/status";
import { useStore } from "../state/store";
import { RetentionBars } from "./CameraPanel";
import { StatusBadge } from "./ui";

const DELAYS = [5, 10, 15, 20, 30];

function useCountdown(expires?: number) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(t);
  }, []);
  return expires ? Math.max(0, Math.round(expires - now)) : null;
}

export function ReviewDrawer({ review }: { review?: ReviewResponse }) {
  const open = useStore((s) => s.drawerOpen);
  const setOpen = useStore((s) => s.setDrawer);
  const approval = useStore((s) => s.approval);
  const setApproval = useStore((s) => s.setApproval);
  const setParentOpen = useStore((s) => s.setParentOpen);
  const log = useStore((s) => s.log);
  const mode = useStore((s) => s.mode);
  const api = useApi();
  const qc = useQueryClient();
  const [delay, setDelay] = useState(15);
  const abort = useRef<AbortController | null>(null);
  const left = useCountdown(review?.expires);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  useEffect(() => () => abort.current?.abort(), []);

  const eligible = !!review && review.action === "REQUEST_REVIEW" && review.affected.length > 0 && review.status !== "UNKNOWN";
  const expired = left === 0;
  const thisIncident = approval.state !== "idle" && review && approval.incident === review.incident;
  const approvedHere = thisIncident && approval.state === "approved";
  const pending = approval.state === "pending";
  const blockedReason = !review
    ? "No review loaded"
    : review.status === "UNKNOWN"
      ? "Evidence unavailable — approval disabled"
      : review.action !== "REQUEST_REVIEW"
        ? "Backend did not request a review"
        : expired
          ? "Incident expired — run a fresh review"
          : null;

  async function approve() {
    if (!review || !eligible || expired) return;
    abort.current?.abort();
    abort.current = new AbortController();
    setApproval({ state: "pending", incident: review.incident, delay });
    try {
      const res = await api.approve({ incident: review.incident, delay_minutes: delay }, abort.current.signal);
      setApproval({ state: "approved", incident: review.incident, delay, response: res, wall: Date.now(), sim: useStore.getState().simMinutes });
      log({ kind: "approval", text: `Dispatcher approved ${delay}-min delay preview for ${res.affected.join(", ")} (${res.delivery})` });
    } catch (e) {
      if (e instanceof ApiError && e.kind === "aborted") return;
      const message = (e as Error).message;
      setApproval({ state: "error", incident: review.incident, delay, message });
      log({ kind: "error", text: `Approval rejected: ${message}` });
    }
  }

  const affectedBuses = BUSES.filter((b) => review?.affected.includes(b.id));
  const otherApproved = approval.state === "approved" && !thisIncident;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-ink-950/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Incident review"
            className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-[460px] flex-col border-l border-line-strong bg-ink-900 shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
          >
            <header className="flex items-start gap-3 border-b border-line px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="eyebrow">Incident review · S1 · CAM-01</div>
                <div className="mt-2 flex items-center gap-2">
                  {review && <StatusBadge status={review.status} size="lg" long />}
                </div>
                {review && (
                  <div className="mt-2 flex flex-wrap gap-x-3 font-mono text-[10.5px] text-fg-3">
                    <span title={review.incident}>id {review.incident.slice(0, 8)}…</span>
                    <span className={clsx(left !== null && left < 60 && "text-warn")}>
                      {left === null ? "" : expired ? "expired" : `expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
                    </span>
                    <span>{mode === "sample" ? "SAMPLE" : "LIVE"}</span>
                  </div>
                )}
              </div>
              <button ref={closeBtn} onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded text-fg-2 hover:bg-ink-700 hover:text-fg" aria-label="Close review">
                <X size={16} />
              </button>
            </header>

            <div className="scroll-thin flex-1 overflow-y-auto">
              {review && (
                <section className="border-b border-line px-5 py-4">
                  <h3 className="eyebrow mb-2.5">Supporting evidence</h3>
                  <div className="grid grid-cols-[120px_1fr] gap-3">
                    {review.image ? (
                      <img src={review.image} alt="Current camera frame" className="aspect-[16/9] w-full rounded border border-line object-cover" />
                    ) : (
                      <div className="aspect-[16/9] rounded bg-ink-700" />
                    )}
                    <RetentionBars review={review} />
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-fg-2">{STATUS_META[review.status].desc}</p>
                </section>
              )}

              <section className="border-b border-line px-5 py-4">
                <h3 className="eyebrow mb-2.5">Affected departures</h3>
                {affectedBuses.length === 0 ? (
                  <p className="text-[12.5px] text-fg-3">None flagged by the backend.</p>
                ) : (
                  <div className="space-y-2">
                    {affectedBuses.map((b) => (
                      <div key={b.id} className="rounded-md border border-line bg-ink-850 px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full" style={{ background: b.color }} />
                          <span className="font-mono text-[13px] font-semibold">{b.id}</span>
                          <span className="ml-auto text-[10.5px] text-fg-3">{b.path.join(" → ")}</span>
                        </div>
                        <table className="mt-2 w-full font-mono text-[11.5px] tnum">
                          <thead>
                            <tr className="text-left text-[9.5px] text-fg-3">
                              <th className="font-normal">PICKUP</th>
                              <th className="font-normal">SCHEDULED</th>
                              <th className="font-normal">WITH +{delay}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {b.stops.map((s) => (
                              <tr key={s}>
                                <td className="py-0.5 font-sans text-fg-2">{STOPS[s].name}</td>
                                <td>{fmtTime(b.times[s])}</td>
                                <td className="text-warn">{fmtTime(b.times[s] + delay)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                    <p className="text-[11.5px] text-fg-3">BUS-2 is not listed: its route uses S4 and never passes CAM-01.</p>
                  </div>
                )}
              </section>

              <section className="px-5 py-4">
                <h3 className="eyebrow mb-2.5">Delay preview</h3>
                <div className="flex gap-1.5" role="radiogroup" aria-label="Delay minutes">
                  {DELAYS.map((d) => (
                    <button
                      key={d}
                      role="radio"
                      aria-checked={delay === d}
                      disabled={!!approvedHere || pending}
                      onClick={() => setDelay(d)}
                      className={clsx(
                        "flex-1 rounded-md border py-2 font-mono text-[13px] tnum disabled:opacity-50",
                        delay === d ? "border-ice bg-ice/10 text-fg" : "border-line text-fg-2 hover:border-line-strong",
                      )}
                    >
                      {d}m
                    </button>
                  ))}
                </div>

                {otherApproved && approval.state === "approved" && (
                  <p className="mt-3 rounded border border-line bg-ink-850 px-3 py-2 text-[11.5px] text-fg-2">
                    A {approval.delay}-minute preview was already approved on an earlier review at {fmtTime(approval.sim)}. This review has a new incident id.
                  </p>
                )}

                {approval.state === "error" && thisIncident && (
                  <div className="mt-3 rounded-md border border-crit/40 bg-crit/10 px-3 py-2 text-[12px] text-crit" role="alert">
                    {approval.message}
                    {/expired|Missing/.test(approval.message) && (
                      <button
                        onClick={() => {
                          setApproval({ state: "idle" });
                          qc.invalidateQueries({ queryKey: ["review"] });
                        }}
                        className="ml-2 inline-flex items-center gap-1 underline"
                      >
                        <RefreshCw size={11} /> Re-run review
                      </button>
                    )}
                  </div>
                )}

                {approvedHere && approval.state === "approved" ? (
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-md border border-mint/40 bg-mint/5 p-3">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-mint">
                      <CheckCircle2 size={15} /> Preview approved by dispatcher
                    </div>
                    <div className="mt-2.5 space-y-1.5 rounded bg-ink-850 p-2.5">
                      <p className="text-[13px]">{approval.response.message}</p>
                      <p className="text-[13px]" lang="hi">
                        {approval.response.hindi}
                      </p>
                    </div>
                    <p className="mt-2 font-mono text-[10.5px] text-fg-3">
                      delivery: {approval.response.delivery} · nothing was sent to parents
                    </p>
                    <button
                      onClick={() => {
                        setOpen(false);
                        setParentOpen(true);
                      }}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-line-strong py-2 text-[12.5px] text-fg hover:bg-ink-700"
                    >
                      <Smartphone size={14} /> Open parent preview
                    </button>
                  </motion.div>
                ) : (
                  <>
                    <button
                      onClick={approve}
                      disabled={!!blockedReason || pending}
                      className={clsx(
                        "mt-4 flex w-full items-center justify-center gap-2 rounded-md py-2.5 text-[13.5px] font-semibold transition-colors",
                        blockedReason ? "hatch cursor-not-allowed border border-dashed border-line-strong text-fg-3" : "bg-ice text-ink-900 hover:bg-[#7fe4f9]",
                      )}
                    >
                      {pending ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />}
                      {pending ? "Requesting preview…" : blockedReason ?? `Approve ${delay}-minute delay preview`}
                    </button>
                    <p className="mt-2 text-[11px] leading-relaxed text-fg-3">
                      Sends <code className="font-mono">POST /v1/approve</code> with this incident id. The backend returns a bilingual preview only; it does not contact parents or move buses.
                    </p>
                  </>
                )}
              </section>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
