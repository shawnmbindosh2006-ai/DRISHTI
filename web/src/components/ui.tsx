import clsx from "clsx";
import { AlertOctagon, AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import type { ReactNode } from "react";
import type { Status } from "../api/types";
import { STATUS_META } from "../lib/status";

/** Offset sightlines converge at a shared vanishing point: the MargDrishti mark. */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" className={className} aria-hidden="true">
      <path d="M3.5 7.5 L15 3.5 L32.5 18 L15 32.5 L3.5 28.5 L23 18 Z" fill="#56D9F5" fillOpacity=".10" />
      <path d="M3.5 7.5 L23 18 L3.5 28.5 M15 3.5 L32.5 18 L15 32.5" fill="none" stroke="#56D9F5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23" cy="18" r="2.5" fill="#50E3B2" />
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
