import clsx from "clsx";
import { ArrowRight, Bus as BusIcon, CircleSlash, GitBranch, ShieldQuestion } from "lucide-react";
import type { ReviewResponse } from "../api/types";
import { BUSES, STOPS, busState, fmtTime } from "../data/network";
import { ACTION_META, STATUS_META, reasonText } from "../lib/status";
import { fmtTime as fmt } from "../data/network";
import { approvedDelay, useStore } from "../state/store";
import { Section, Skeleton, StatusBadge } from "./ui";

export function DecisionCard({ review, loading, failed = false }: { review?: ReviewResponse; loading: boolean; failed?: boolean }) {
  const setDrawer = useStore((s) => s.setDrawer);
  const approval = useStore((s) => s.approval);
  const latched = useStore((s) => s.latched);
  if (!review && failed && !loading) {
    return (
      <div className="border-b border-line px-4 py-4" role="status">
        <span className="eyebrow">Current decision</span>
        <div className="mt-2.5 flex items-center gap-2">
          <StatusBadge status="UNKNOWN" size="lg" />
          <span className="text-[13px] text-fg-2">No decision</span>
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-fg-2">
          The review request failed, so nothing is assessed and no departure can be approved. Details are in the Camera panel.
        </p>
      </div>
    );
  }
  if (!review) {
    return (
      <div className="space-y-2 px-4 py-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }
  const act = ACTION_META[review.action];
  const approved = approval.state === "approved";
  return (
    <div className="border-b border-line px-4 py-4" aria-live="polite">
      <div className="flex items-center justify-between">
        <span className="eyebrow">Current decision · {review.camera}</span>
        {loading && <span className="font-mono text-[10px] text-fg-3">updating…</span>}
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <StatusBadge status={review.status} size="lg" />
        <span className="text-[13px] text-fg-2">{STATUS_META[review.status].label}</span>
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-fg-2">
        {review.status === "UNKNOWN" ? reasonText(review.reason) + ". " : ""}
        {act.desc}
      </p>
      {review.action === "REQUEST_REVIEW" && (
        <button
          onClick={() => setDrawer(true)}
          className={clsx(
            "mt-3 flex w-full items-center justify-between rounded-md px-3 py-2 text-[13px] font-semibold",
            approved ? "border border-mint/40 bg-mint/10 text-mint" : review.status === "RED" ? "bg-crit text-ink-900" : "bg-warn text-ink-900",
          )}
        >
          {approved ? `Delay preview approved · ${approval.delay} min` : `Review ${review.affected.length} departures`}
          <ArrowRight size={15} />
        </button>
      )}
      {review.status === "UNKNOWN" && latched && (
        <div className="mt-3 rounded-md border px-3 py-2 text-[12px] leading-relaxed" style={{ borderColor: STATUS_META[latched.status].color, color: STATUS_META[latched.status].color }}>
          <div className="flex items-center gap-2 font-semibold">
            <StatusBadge status={latched.status} size="sm" /> Warning held from {fmt(latched.at)}
          </div>
          <p className="mt-1 text-fg-2">
            The camera fault does not clear the earlier {latched.status} decision for {latched.affected.join(", ")}. It stays until a usable frame reads low attenuation.
          </p>
        </div>
      )}
      {review.action === "VERIFY_CAMERA" && (
        <div className="hatch mt-3 flex items-center gap-2 rounded-md border border-dashed border-unknown/50 px-3 py-2 text-[12.5px] text-unknown">
          <ShieldQuestion size={15} /> Approval disabled until evidence is restored
        </div>
      )}
    </div>
  );
}

export function FleetList({ review }: { review?: ReviewResponse }) {
  const sim = useStore((s) => s.simMinutes);
  const approval = useStore((s) => s.approval);
  const focus = useStore((s) => s.focusBus);
  const setFocus = useStore((s) => s.setFocusBus);
  const affected = review?.affected ?? [];
  const unknown = review?.status === "UNKNOWN";
  return (
    <Section title="Fleet · route exposure" right={<span className="font-mono text-[10px] text-fg-3">segment S1 under camera</span>}>
      <ul className="space-y-2">
        {BUSES.map((b) => {
          const usesS1 = b.segments.includes("S1");
          const isAff = affected.includes(b.id);
          const delay = approvedDelay(approval, b.id);
          const st = busState(b, sim, delay);
          return (
            <li key={b.id}>
              <button
                onClick={() => setFocus(focus === b.id ? null : b.id)}
                aria-pressed={focus === b.id}
                className={clsx(
                  "w-full rounded-md border px-3 py-2.5 text-left transition-colors",
                  focus === b.id ? "border-ice/60 bg-ink-700" : "border-line bg-ink-850 hover:border-line-strong",
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded" style={{ background: `${b.color}22`, color: b.color }}>
                    <BusIcon size={14} />
                  </span>
                  <span className="font-mono text-[13px] font-semibold">{b.id}</span>
                  <span className="font-mono text-[10.5px] text-fg-3">{b.path.join(" → ")}</span>
                  <span className="ml-auto">
                    {isAff ? (
                      <span className={clsx("rounded px-1.5 py-0.5 text-[10.5px] font-semibold", review?.status === "RED" ? "bg-crit/15 text-crit" : "bg-warn/15 text-warn")}>
                        EXPOSED
                      </span>
                    ) : usesS1 && unknown ? (
                      <span className="hatch rounded border border-dashed border-unknown/50 px-1.5 py-0.5 text-[10.5px] font-semibold text-unknown">UNVERIFIED</span>
                    ) : (
                      <span className="rounded bg-ink-600 px-1.5 py-0.5 text-[10.5px] font-semibold text-fg-3">NOT FLAGGED</span>
                    )}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-fg-2">
                  {usesS1 ? <GitBranch size={12} className="text-fg-3" /> : <CircleSlash size={12} className="text-mint" />}
                  {usesS1 ? "Travels S1 past CAM-01" : "Bypasses S1 via S4 — no camera exposure"}
                </div>
                <div className="mt-2 grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-0.5 font-mono text-[11px] tnum">
                  {b.stops.map((sid) => (
                    <Row key={sid} label={STOPS[sid].name} sched={b.times[sid]} delay={delay} />
                  ))}
                  <Row label="School arrival" sched={b.arrive} delay={delay} />
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded bg-ink-600">
                  <div className="h-full rounded" style={{ width: `${st.progress * 100}%`, background: b.color }} />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 text-[11px] leading-relaxed text-fg-3">
        Exposure comes from the backend's <code className="font-mono">trace_routes</code> tool. The interface never overrides it.
      </p>
    </Section>
  );
}

function Row({ label, sched, delay }: { label: string; sched: number; delay: number }) {
  return (
    <>
      <span className="truncate font-sans text-fg-2">{label}</span>
      <span className={clsx(delay ? "text-fg-3 line-through" : "text-fg")}>{fmtTime(sched)}</span>
      <span className={clsx(delay ? "text-warn" : "text-transparent")}>{delay ? fmtTime(sched + delay) : "--:--"}</span>
    </>
  );
}

export function EventLog() {
  const events = useStore((s) => s.events);
  return (
    <Section title="Incident timeline" className="border-b-0">
      {events.length === 0 ? (
        <p className="text-[12px] text-fg-3">No events yet. Move the fog slider or choose a scenario.</p>
      ) : (
        <ol className="space-y-2">
          {events.slice(0, 14).map((e) => (
            <li key={e.id} className="flex gap-2.5 text-[12px]">
              <span className="mt-0.5 font-mono text-[10.5px] text-fg-3 tnum">{fmtTime(e.at)}</span>
              <span
                className={clsx("mt-1.5 size-1.5 shrink-0 rounded-full", e.kind === "error" && "bg-crit")}
                style={{ background: e.status ? STATUS_META[e.status].color : e.kind === "approval" ? "var(--c-ok)" : e.kind === "error" ? undefined : "#64748b" }}
              />
              <span className="leading-snug text-fg-2">{e.text}</span>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
