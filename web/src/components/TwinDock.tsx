import clsx from "clsx";
import { CloudFog } from "lucide-react";
import { useState } from "react";
import type { ReviewResponse } from "../api/types";
import { PRESETS, useStore } from "../state/store";
import { StatusBadge } from "./ui";

export function TwinDock({ review, loading }: { review?: ReviewResponse; loading: boolean }) {
  const density = useStore((s) => s.density);
  const scenario = useStore((s) => s.scenario);
  const presetId = useStore((s) => s.presetId);
  const setDensity = useStore((s) => s.setDensity);
  const setScenario = useStore((s) => s.setScenario);
  const fault = !["fog", "partial", "glare"].includes(scenario);
  const [more, setMore] = useState(false);
  const shown = more ? PRESETS : PRESETS.filter((p) => ["clear", "dense", "blocked", "recovery"].includes(p.id) || p.id === presetId);

  return (
    <div className="pointer-events-auto rounded-lg border border-line-strong bg-ink-900/95 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.8)] backdrop-blur-sm">
      <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:gap-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="hidden shrink-0 sm:block">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold">
              <CloudFog size={15} className="text-ice" /> Winter digital twin
            </div>
            <div className="font-mono text-[9.5px] tracking-wide text-warn/90">SIMULATION INPUT</div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between">
              <label htmlFor="density" className="text-[11.5px] text-fg-2">
                Fog density {fault && <span className="text-fg-3">· disabled during camera fault</span>}
              </label>
              <span className="font-mono text-[13px] font-semibold tnum">{fault ? "—" : density.toFixed(2)}</span>
            </div>
            <input
              id="density"
              type="range"
              className="range"
              min={0}
              max={1}
              step={0.05}
              value={density}
              disabled={fault}
              onChange={(e) => setDensity(+e.target.value)}
              aria-valuetext={`Fog density ${density.toFixed(2)}`}
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2.5 lg:border-l lg:border-line lg:pl-5">
          <div>
            <div className="font-mono text-[9.5px] tracking-wide text-fg-3">MODEL OUTPUT</div>
            <div className="mt-1 flex items-center gap-2">
              {review ? <StatusBadge status={review.status} /> : <span className="text-fg-3">…</span>}
              <span className={clsx("size-1.5 rounded-full", loading ? "animate-pulse bg-ice" : "bg-transparent")} aria-hidden />
            </div>
          </div>
        </div>
      </div>
      <div className="scroll-thin flex gap-1.5 overflow-x-auto border-t border-line px-3 py-2" role="group" aria-label="Scenario presets">
        {shown.map((p) => (
          <button
            key={p.id}
            onClick={() => setScenario(p.scenario, p.density, p.id)}
            aria-pressed={presetId === p.id}
            title={p.hint}
            className={clsx(
              "shrink-0 rounded-[5px] border px-2 py-1 text-[11.5px] whitespace-nowrap transition-colors",
              presetId === p.id ? "border-ice/60 bg-ice/10 text-fg" : "border-line text-fg-3 hover:border-line-strong hover:text-fg-2",
              ["blocked", "partial", "blur", "glare", "stale"].includes(p.id) && presetId !== p.id && "border-dashed",
            )}
          >
            {p.label}
          </button>
        ))}
        <button onClick={() => setMore(!more)} className="shrink-0 rounded-[5px] px-2 py-1 text-[11.5px] text-ice" aria-expanded={more}>
          {more ? "Fewer" : "More scenarios…"}
        </button>
      </div>
    </div>
  );
}
