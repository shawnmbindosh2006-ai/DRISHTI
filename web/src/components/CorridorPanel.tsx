import clsx from "clsx";
import { motion } from "motion/react";
import { AlertTriangle, Camera, Eye, Plus, Route as RouteIcon, Scale, Users } from "lucide-react";
import { useMemo } from "react";
import { useCorridor } from "../api/hooks";
import type { CorridorRequest, InspectionPlan, SegmentIntel } from "../api/types";
import { BUSES, CONTRACT_ROUTES, SEGMENTS, cameraById } from "../data/network";
import { SEGMENT_STATE } from "../lib/corridor";
import { PHASE_META, reasonText } from "../lib/status";
import { useStore } from "../state/store";
import { Section, Skeleton, StatusBadge, Tip } from "./ui";

/** Cameras and frame sequences come from corridor.json in the repository root. */
export const CORRIDOR_CAMERAS: CorridorRequest["cameras"] = [
  { camera: "CAM-01", segment: "S1", frames: [0.2, 0.7, 0.9] },
  { camera: "CAM-02", segment: "S1", frames: [0.2, 0.1, 0.1] },
  { camera: "CAM-03", segment: "S2", frames: [0.8, 0.9, "blocked"] },
  { camera: "CAM-04", segment: "S3", frames: [0, 0.1] },
  { camera: "CAM-05", segment: "S4", frames: ["stale"] },
];
/** Same corridor, but CAM-02 now sees the fog too: CONFLICT becomes MULTIPLE_SIGNALS. */
export const CORRIDOR_AGREE: CorridorRequest["cameras"] = CORRIDOR_CAMERAS.map((c) =>
  c.camera === "CAM-02" ? { ...c, frames: [0.2, 0.75, 0.9] } : c,
);

/** Compact legend shown over the dispatcher map. */
export function CorridorLegend() {
  const budget = useStore((s) => s.budget);
  const agree = useStore((s) => s.corridorAgree);
  const q = useCorridor({ budget, routes: CONTRACT_ROUTES, cameras: agree ? CORRIDOR_AGREE : CORRIDOR_CAMERAS });
  const d = q.data;
  if (!d) return null;
  const rows = Object.entries(d.segments).filter(([, v]) => v.state !== "MONITOR");
  if (!rows.length) return null;
  return (
    <div className="pointer-events-none rounded-md border border-line bg-ink-900/92 px-2.5 py-2 backdrop-blur">
      <div className="eyebrow mb-1.5">Corridor · {rows.length} roads flagged</div>
      <ul className="space-y-1">
        {rows.map(([id, v]) => {
          const m = SEGMENT_STATE[v.state];
          return (
            <li key={id} className="flex items-center gap-1.5 text-[10.5px] whitespace-nowrap">
              <span
                className={clsx("h-1.5 w-4 shrink-0 rounded-sm", m.hatch && "hatch border border-dashed")}
                style={{ background: m.hatch ? undefined : m.color, borderColor: m.hatch ? m.color : undefined }}
              />
              <span className="font-mono font-semibold">{id}</span>
              <span style={{ color: m.color }}>{m.label}</span>
              {d.plan.inspect.includes(id) && <span className="ml-1 font-mono text-ice">inspect</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function CorridorPanel() {
  const budget = useStore((s) => s.budget);
  const setBudget = useStore((s) => s.setBudget);
  const agree = useStore((s) => s.corridorAgree);
  const setAgree = useStore((s) => s.setCorridorAgree);
  const focusSeg = useStore((s) => s.focusSegment);
  const setFocusSeg = useStore((s) => s.setFocusSegment);
  const req: CorridorRequest = useMemo(
    () => ({ budget, routes: CONTRACT_ROUTES, cameras: agree ? CORRIDOR_AGREE : CORRIDOR_CAMERAS }),
    [budget, agree],
  );
  const q = useCorridor(req);
  const data = q.data;

  if (q.isError && !data)
    return (
      <div className="m-4 rounded-md border border-crit/40 bg-crit/5 p-3 text-[12.5px] text-crit" role="alert">
        <div className="font-semibold">Corridor request failed</div>
        <p className="mt-1 text-fg-2">{(q.error as Error).message}</p>
        <button onClick={() => q.refetch()} className="mt-2 underline">
          Retry
        </button>
      </div>
    );

  const segs = data ? Object.entries(data.segments) : [];
  const flagged = segs.filter(([, v]) => v.state !== "MONITOR").length;

  return (
    <div>
      <Section
        title="Corridor · POST /v1/corridor"
        right={<span className="font-mono text-[10px] text-fg-3">{data?.diagnostic_only ? "diagnostic only" : ""}</span>}
      >
        <p className="text-[12.5px] leading-relaxed text-fg-2">
          Five cameras over four roads. The backend reduces each camera's recent frames to one reading, then decides what the road as a whole
          can be said to show.
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <Stat k="Cameras" v={CORRIDOR_CAMERAS.length} icon={Camera} />
          <Stat k="Roads watched" v={segs.length || 4} icon={RouteIcon} />
          <Stat k="Need attention" v={flagged} icon={AlertTriangle} tone={flagged ? "warn" : undefined} />
        </div>
        <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-md border border-line bg-ink-850 px-2.5 py-2">
          <input type="checkbox" className="mt-0.5 accent-[#56D9F5]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span className="text-[12px] leading-snug">
            <span className="font-medium">Make CAM-02 see the fog too</span>
            <span className="block text-fg-3">
              Shows the difference between two cameras disagreeing and two cameras agreeing on the same road.
            </span>
          </span>
        </label>
      </Section>

      <Section title="Road by road">
        {!data ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <ul className="space-y-2">
            {segs.map(([id, v]) => (
              <SegmentCard
                key={id}
                id={id}
                intel={v}
                inPlan={data.plan.inspect.includes(id)}
                inExpanded={data.expanded_plan.inspect.includes(id)}
                open={focusSeg === id}
                onToggle={() => setFocusSeg(focusSeg === id ? null : id)}
              />
            ))}
          </ul>
        )}
      </Section>

      <Section title="Where to send the one inspection">
        <p className="mb-2.5 text-[12.5px] leading-relaxed text-fg-2">
          Inspections are scarce. The backend searches every combination of flagged roads and picks the set that clears the most scheduled
          pickups, counting each bus once even when it crosses several roads.
        </p>
        <div className="flex items-center gap-2">
          <label htmlFor="budget" className="text-[12px] text-fg-2">
            Inspection slots
          </label>
          <input
            id="budget"
            type="range"
            className="range flex-1"
            min={0}
            max={4}
            step={1}
            value={budget}
            onChange={(e) => setBudget(+e.target.value)}
            aria-valuetext={`${budget} inspection slots`}
          />
          <span className="w-4 text-right font-mono text-[13px] font-semibold tnum">{budget}</span>
        </div>
        {data && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <PlanCard title={`With ${budget}`} plan={data.plan} />
            <PlanCard title={`With ${budget + 1}`} plan={data.expanded_plan} gain={data.expanded_plan.stop_visits - data.plan.stop_visits} />
          </div>
        )}
        {data && <Gain plan={data.plan} expanded={data.expanded_plan} budget={budget} />}
      </Section>
    </div>
  );
}

function Stat({ k, v, icon: Icon, tone }: { k: string; v: number; icon: typeof Camera; tone?: "warn" }) {
  return (
    <div className="rounded-md border border-line bg-ink-850 px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] text-fg-3 uppercase">
        <Icon size={11} /> {k}
      </div>
      <div className={clsx("mt-0.5 font-mono text-[18px] leading-none font-semibold tnum", tone === "warn" ? "text-warn" : "text-fg")}>{v}</div>
    </div>
  );
}

function SegmentCard({
  id,
  intel,
  inPlan,
  inExpanded,
  open,
  onToggle,
}: {
  id: string;
  intel: SegmentIntel;
  inPlan: boolean;
  inExpanded: boolean;
  open: boolean;
  onToggle(): void;
}) {
  const m = SEGMENT_STATE[intel.state];
  return (
    <li>
      <button
        onClick={onToggle}
        aria-expanded={open}
        className={clsx("w-full rounded-md border px-3 py-2.5 text-left transition-colors", open ? "border-ice/60 bg-ink-700" : "border-line bg-ink-850 hover:border-line-strong")}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[13px] font-semibold">{id}</span>
          <span className="truncate text-[11.5px] text-fg-3">{SEGMENTS[id]?.label}</span>
          <span
            className={clsx("ml-auto rounded px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap", m.hatch && "hatch border border-dashed")}
            style={{ color: m.color, borderColor: m.hatch ? `color-mix(in srgb, ${m.color} 50%, transparent)` : undefined, background: m.hatch ? undefined : `color-mix(in srgb, ${m.color} 14%, transparent)` }}
          >
            {m.label}
          </span>
        </div>
        <p className="mt-1.5 text-[12px] leading-snug text-fg-2">{m.desc}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
          {intel.buses.length ? (
            intel.buses.map((b) => (
              <span key={b} className="rounded bg-ink-600 px-1.5 py-0.5 font-mono" style={{ color: BUSES.find((x) => x.id === b)?.color }}>
                {b}
              </span>
            ))
          ) : (
            <span className="text-fg-3">no buses</span>
          )}
          {inPlan && (
            <span className="ml-auto flex items-center gap-1 rounded bg-ice/15 px-1.5 py-0.5 font-semibold text-ice">
              <Eye size={10} /> inspect first
            </span>
          )}
          {!inPlan && inExpanded && (
            <span className="ml-auto flex items-center gap-1 rounded border border-ice/35 px-1.5 py-0.5 text-ice/80">
              <Plus size={10} /> with one more slot
            </span>
          )}
        </div>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-2.5 space-y-1.5 overflow-hidden border-t border-line pt-2.5">
            {intel.reports.map((r) => (
              <div key={r.camera} className="flex flex-wrap items-center gap-2 text-[11.5px]">
                <span className="font-mono font-semibold">{r.camera}</span>
                <span className="text-fg-3">{cameraById(r.camera)?.label}</span>
                <StatusBadge status={r.status} size="sm" />
                <span style={{ color: PHASE_META[r.phase].color }}>{PHASE_META[r.phase].label}</span>
                <span className="text-fg-3">· {reasonText(r.reason)}</span>
                {r.retention.length > 0 && <span className="ml-auto font-mono text-fg-2 tnum">far {Math.round((r.retention[2] ?? 0) * 100)}%</span>}
                {r.review_latched && <span className="font-mono text-[10px] text-crit">latched</span>}
              </div>
            ))}
          </motion.div>
        )}
      </button>
    </li>
  );
}

function PlanCard({ title, plan, gain }: { title: string; plan: InspectionPlan; gain?: number }) {
  return (
    <div className={clsx("rounded-md border p-2.5", gain !== undefined ? "border-dashed border-line-strong" : "border-line bg-ink-850")}>
      <div className="flex items-center gap-1.5 text-[10px] text-fg-3 uppercase">
        <Scale size={11} /> {title} {gain !== undefined && gain > 0 && <span className="text-mint">+{gain} stops</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {plan.inspect.length ? (
          plan.inspect.map((s) => (
            <span key={s} className="rounded bg-ice/15 px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-ice">
              {s}
            </span>
          ))
        ) : (
          <span className="text-[11.5px] text-fg-3">nothing inspected</span>
        )}
      </div>
      <div className="mt-2 space-y-0.5 text-[11.5px]">
        <div className="flex justify-between">
          <span className="text-fg-3">Buses covered</span>
          <span className="font-mono tnum">{plan.covered_routes.length}</span>
        </div>
        <div className="flex justify-between">
          <Tip label="Pickups at the stops of every covered bus, counted once per bus">
            <span className="text-fg-3">Pickups cleared</span>
          </Tip>
          <span className="font-mono tnum">{plan.stop_visits}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-fg-3">Still waiting</span>
          <span className="font-mono tnum">{plan.pending.join(", ") || "none"}</span>
        </div>
      </div>
    </div>
  );
}

function Gain({ plan, expanded, budget }: { plan: InspectionPlan; expanded: InspectionPlan; budget: number }) {
  const extra = expanded.covered_routes.filter((b) => !plan.covered_routes.includes(b));
  return (
    <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-fg-2">
      <Users size={13} className="mt-0.5 shrink-0 text-fg-3" />
      {extra.length ? (
        <span>
          A {budget + 1}
          <sup>th</sup> slot would add {extra.join(", ")} and {expanded.stop_visits - plan.stop_visits} more pickups. Roads left unverified are
          never reported as clear.
        </span>
      ) : (
        <span>An extra slot would not cover any further bus. Roads left unverified are never reported as clear.</span>
      )}
    </p>
  );
}
