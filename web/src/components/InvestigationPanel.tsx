import clsx from "clsx";
import { motion } from "motion/react";
import { Camera, ChevronDown, Lock, Route, Sigma, Split, UserCheck } from "lucide-react";
import { useState } from "react";
import type {
  CheckAlternativeResult,
  CheckCameraResult,
  ReviewResponse,
  TestHazeResult,
  ToolName,
  TraceRoutesResult,
  TraceStep,
} from "../api/types";
import { ACTION_META, reasonText } from "../lib/status";
import { Section, Skeleton, StatusBadge } from "./ui";

const ORDER: { tool: ToolName; title: string; question: string; icon: typeof Camera }[] = [
  { tool: "check_camera", title: "check_camera", question: "Is the frame fresh and usable?", icon: Camera },
  { tool: "test_haze", title: "test_haze", question: "Does the contrast loss look like fog or a camera fault?", icon: Sigma },
  { tool: "trace_routes", title: "trace_routes", question: "Which buses travel the watched segment?", icon: Route },
  { tool: "check_alternative", title: "check_alternative", question: "Would a weaker fog change the decision?", icon: Split },
];

/** Two real numbers from test_haze, drawn to scale: lower error wins. */
function FitBars({ depth, uniform }: { depth: number; uniform: number }) {
  const max = Math.max(depth, uniform, 0.001);
  const rows = [
    { k: "Fog (loss grows with distance)", v: depth, win: depth < uniform },
    { k: "Dimming (everything loses equally)", v: uniform, win: uniform < depth },
  ];
  return (
    <div className="mt-2 space-y-1.5">
      {rows.map((r) => (
        <div key={r.k}>
          <div className="flex items-baseline justify-between text-[10.5px]">
            <span className={r.win ? "text-fg" : "text-fg-3"}>{r.k}</span>
            <span className="font-mono tnum text-fg-2">{r.v.toFixed(3)}</span>
          </div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-sm bg-ink-600">
            <div
              className="h-full rounded-sm transition-[width] duration-500"
              style={{ width: `${(r.v / max) * 100}%`, background: r.win ? "var(--c-ok)" : "var(--c-crit)" }}
            />
          </div>
        </div>
      ))}
      <p className="text-[10.5px] leading-snug text-fg-3">How far each explanation is from the measurements. Shorter bar is the better fit.</p>
    </div>
  );
}

/** The three measured retention values, drawn near → far. */
function RetentionCurve({ v }: { v: number[] }) {
  if (v.length < 3) return null;
  const pts = v.map((y, i) => [8 + i * 56, 38 - y * 30] as const);
  const d = `M${pts.map((p) => p.join(",")).join(" L")}`;
  return (
    <svg viewBox="0 0 128 44" className="mt-2 h-11 w-full" aria-hidden>
      <line x1="8" y1="38" x2="120" y2="38" stroke="#1c2c40" />
      <path d={d} fill="none" stroke="#56D9F5" strokeWidth="1.6" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r="2.4" fill={v[i] > 0.5 ? "#50E3B2" : v[i] > 0.2 ? "#FFB84D" : "#FF5768"} />
      ))}
      {["near", "mid", "far"].map((t, i) => (
        <text key={t} x={8 + i * 56} y={43} fontSize="5" fill="#64748b" textAnchor="middle">
          {t}
        </text>
      ))}
    </svg>
  );
}

function insight(step: TraceStep): { text: string; facts: [string, string][] } {
  const r = step.result as unknown as Record<string, unknown>;
  if ("skipped" in r) return { text: `Skipped — ${r.skipped}.`, facts: [] };
  switch (step.tool) {
    case "check_camera": {
      const c = step.result as CheckCameraResult;
      return {
        text:
          c.status === "UNKNOWN"
            ? `${reasonText(c.reason)}. The investigation stops here and abstains.`
            : `Frame accepted (${c.age_seconds} s old). Far-band contrast is ${Math.round((c.retention[2] ?? 0) * 100)}% of the clear reference.`,
        facts: c.retention.length ? (["Near", "Middle", "Far"].map((b, i) => [b, `${Math.round((c.retention[i] ?? 0) * 100)}%`]) as [string, string][]) : [["Reason", c.reason]],
      };
    }
    case "test_haze": {
      const h = step.result as TestHazeResult;
      return {
        text: h.favours_depth
          ? `Loss grows with distance, as haze does. The depth model fits ${(h.uniform_error / Math.max(h.depth_error, 1e-3)).toFixed(0)}× better than uniform dimming.`
          : "The pattern does not separate from uniform dimming. Treated as ambiguous rather than fog.",
        facts: [
          ["Best simulated density", h.best_simulated_density.toFixed(2)],
          ["Depth-model error", h.depth_error.toFixed(3)],
          ["Uniform-loss error", h.uniform_error.toFixed(3)],
        ],
      };
    }
    case "trace_routes": {
      const t = step.result as TraceRoutesResult;
      return {
        text: t.buses.length ? `${t.buses.join(" and ")} use S1, with ${t.stop_visits} pickup visits between them. BUS-2 is not on S1.` : "No bus uses the watched segment.",
        facts: [
          ["Buses on S1", t.buses.join(", ") || "none"],
          ["Stop visits", String(t.stop_visits)],
        ],
      };
    }
    case "check_alternative": {
      const a = step.result as CheckAlternativeResult;
      return {
        text: `At half the fitted density (${a.simulated_density.toFixed(2)}) the classifier would say ${a.simulated_status}. This is a sensitivity check, not a forecast.`,
        facts: [
          ["Counterfactual density", a.simulated_density.toFixed(2)],
          ["Counterfactual status", a.simulated_status],
          ["Forecast", a.forecast ? "yes" : "no"],
        ],
      };
    }
  }
}

export function InvestigationPanel({ review }: { review?: ReviewResponse }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!review)
    return (
      <div className="space-y-3 p-4">
        {ORDER.map((o) => (
          <Skeleton key={o.tool} className="h-16 w-full" />
        ))}
      </div>
    );
  const ran = new Map(review.trace.map((s) => [s.tool, s]));
  const alt = ran.get("check_alternative")?.result as CheckAlternativeResult | undefined;
  return (
    <div>
      <Section
        title="Investigation assistant"
        right={<span className="font-mono text-[10.5px] text-fg-3">{review.planner}</span>}
      >
        <div className="flex items-start gap-2 rounded-md border border-line bg-ink-850 px-3 py-2 text-[11.5px] leading-relaxed text-fg-2">
          <Lock size={13} className="mt-0.5 shrink-0 text-ice" />
          <span>
            Four read-only tools, run in a fixed policy order. The assistant cannot approve, delay, reroute or message anyone. Below is the
            backend's actual trace{review.selected_tools.length ? `; Bedrock selected ${review.selected_tools.join(", ")}` : ""}.
          </span>
        </div>
      </Section>
      <ol className="relative px-4 py-3">
        <span className="absolute top-6 bottom-6 left-[31px] w-px bg-line" aria-hidden />
        {ORDER.map((o, i) => {
          const step = ran.get(o.tool);
          const Icon = o.icon;
          const info = step ? insight(step) : null;
          const isOpen = open === o.tool;
          return (
            <motion.li
              key={o.tool + review.status}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.12, duration: 0.3 }}
              className="relative mb-3 flex gap-3 last:mb-0"
            >
              <span
                className={clsx(
                  "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border",
                  step ? "border-ice/60 bg-ink-700 text-ice" : "border-dashed border-line-strong bg-ink-900 text-fg-3",
                )}
              >
                <Icon size={14} />
              </span>
              <div className={clsx("min-w-0 flex-1 rounded-md border px-3 py-2.5", step ? "border-line bg-ink-850" : "border-dashed border-line")}>
                <div className="flex items-center gap-2">
                  <code className="font-mono text-[12px] font-semibold text-fg">{o.title}</code>
                  <span className="ml-auto font-mono text-[10px] text-fg-3">{step ? `step ${review.trace.indexOf(step) + 1}` : "not run"}</span>
                </div>
                <p className="mt-0.5 text-[11.5px] text-fg-3">{o.question}</p>
                {info ? (
                  <>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg-2">{info.text}</p>
                    {step!.tool === "check_camera" && "retention" in step!.result && (step!.result as CheckCameraResult).retention.length > 0 && (
                      <RetentionCurve v={(step!.result as CheckCameraResult).retention as number[]} />
                    )}
                    {step!.tool === "test_haze" && !("skipped" in step!.result) && (
                      <FitBars depth={(step!.result as TestHazeResult).depth_error} uniform={(step!.result as TestHazeResult).uniform_error} />
                    )}
                    {info.facts.length > 0 && (
                      <dl className="mt-2 grid grid-cols-3 gap-1.5">
                        {info.facts.map(([k, v]) => (
                          <div key={k} className="rounded bg-ink-700 px-2 py-1">
                            <dt className="truncate text-[9.5px] text-fg-3 uppercase">{k}</dt>
                            <dd className="font-mono text-[12px] tnum">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <button
                      onClick={() => setOpen(isOpen ? null : o.tool)}
                      className="mt-2 flex items-center gap-1 text-[11px] text-fg-3 hover:text-fg-2"
                      aria-expanded={isOpen}
                    >
                      <ChevronDown size={12} className={clsx("transition-transform", isOpen && "rotate-180")} /> Raw tool output
                    </button>
                    {isOpen && (
                      <pre className="scroll-thin mt-1.5 overflow-x-auto rounded bg-ink-950 p-2 font-mono text-[10.5px] text-fg-2">
                        {JSON.stringify(step!.result, null, 2)}
                      </pre>
                    )}
                  </>
                ) : (
                  <p className="mt-1.5 text-[12px] text-fg-3">
                    {review.status === "UNKNOWN" ? "Not run: evidence was unusable." : "Not run: no elevated signal, so the policy stopped after the camera check."}
                  </p>
                )}
              </div>
            </motion.li>
          );
        })}
      </ol>
      {alt && (
        <Section title="Counterfactual comparison">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-md border border-line bg-ink-850 p-2.5">
              <div className="text-[10.5px] text-fg-3">Observed</div>
              <div className="mt-1.5"><StatusBadge status={review.status} /></div>
            </div>
            <div className="rounded-md border border-dashed border-line-strong p-2.5">
              <div className="text-[10.5px] text-fg-3">Half the fog ({alt.simulated_density.toFixed(2)})</div>
              <div className="mt-1.5"><StatusBadge status={alt.simulated_status} /></div>
            </div>
          </div>
        </Section>
      )}
      <Section title="Recommended human action" className="border-b-0">
        <div className="flex items-start gap-2.5">
          <UserCheck size={16} className="mt-0.5 text-ice" />
          <div>
            <div className="text-[13px] font-semibold">{ACTION_META[review.action].label}</div>
            <p className="mt-0.5 text-[12px] leading-relaxed text-fg-2">{ACTION_META[review.action].desc}</p>
          </div>
        </div>
      </Section>
    </div>
  );
}
