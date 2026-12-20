import clsx from "clsx";
import { AlertOctagon, AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import type { ReactNode } from "react";
import type { Status } from "../api/types";
import { STATUS_META } from "../lib/status";

/** DRISHTI mark: two camera apertures read as a frog's eyes above a horizon line. */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  const blades = [0, 60, 120, 180, 240, 300];
  const eye = (cx: number) => (
    <g transform={`translate(${cx} 13)`}>
      <circle r="7.2" fill="#0D1724" stroke="#56D9F5" strokeWidth="1.6" />
      {blades.map((a) => (
        <line
          key={a}
          x1="0"
          y1="-2.6"
          x2="0"
          y2="-7"
          stroke="#56D9F5"
          strokeOpacity="0.55"
          strokeWidth="1"
          transform={`rotate(${a + 18})`}
        />
      ))}
      <circle r="2.3" fill="#F1F5F9" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" className={className} aria-hidden="true">
      {eye(10.5)}
      {eye(25.5)}
      <path d="M3 27.5 Q18 20.5 33 27.5" fill="none" stroke="#50E3B2" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 31.5 Q18 27.5 28 31.5" fill="none" stroke="#50E3B2" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

const PLAIN_EN: Record<Status, string> = { GREEN: "Clear", AMBER: "Reduced", RED: "Poor", UNKNOWN: "No reading" };
const ICON = { GREEN: CheckCircle2, AMBER: AlertTriangle, RED: AlertOctagon, UNKNOWN: HelpCircle };

export function StatusBadge({ status, size = "md", long }: { status: Status; size?: "sm" | "md" | "lg"; long?: boolean }) {
  const m = STATUS_META[status];
  const Icon = ICON[status];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-[5px] border font-semibold tracking-wide whitespace-nowrap",
        size === "sm" && "px-1.5 py-0.5 text-[10.5px]",
        size === "md" && "px-2 py-1 text-xs",
        size === "lg" && "px-2.5 py-1.5 text-sm",
        status === "UNKNOWN" && "hatch border-dashed",
      )}
      style={{ color: m.color, borderColor: `color-mix(in srgb, ${m.color} 45%, transparent)`, backgroundColor: status === "UNKNOWN" ? undefined : `color-mix(in srgb, ${m.color} 10%, transparent)` }}
      title={m.desc}
    >
      <Icon size={size === "lg" ? 16 : size === "md" ? 13 : 11} strokeWidth={2.4} aria-hidden />
      <span>{long ? m.label : PLAIN_EN[status]}</span>
    </span>
  );
}

export function Tip({ label, children, side = "top" }: { label: string; children: ReactNode; side?: "top" | "bottom" }) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={clsx(
          "pointer-events-none absolute left-1/2 z-50 w-max max-w-64 -translate-x-1/2 rounded-md border border-line-strong bg-ink-950 px-2 py-1.5 text-[11.5px] leading-snug text-fg-2 opacity-0 shadow-lg transition-opacity delay-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
        )}
      >
        {label}
      </span>
    </span>
  );
}

export function SimTag({ children = "SIMULATED", className }: { children?: ReactNode; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-[4px] border border-warn/35 bg-warn/8 px-1.5 py-px font-mono text-[9.5px] font-semibold tracking-[0.08em] text-warn/90",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={clsx("relative overflow-hidden rounded bg-ink-700", className)}>
      <div className="sweep absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent" />
    </div>
  );
}

export function Section({ title, right, children, className }: { title: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("border-b border-line px-4 py-3.5", className)}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="eyebrow">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Kv({ k, v, mono }: { k: ReactNode; v: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-[12.5px]">
      <span className="text-fg-3">{k}</span>
      <span className={clsx("text-right text-fg", mono && "font-mono text-[12px] tnum")}>{v}</span>
    </div>
  );
}
