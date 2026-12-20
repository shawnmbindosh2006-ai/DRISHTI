import clsx from "clsx";
import { Clapperboard, Pause, Play, RotateCcw, Smartphone } from "lucide-react";
import { useHealth } from "../api/hooks";
import { API_URL } from "../api/live";
import { fmtTime } from "../data/network";
import { useStore } from "../state/store";
import { Logo, Tip } from "./ui";

export function TopBar({ onDemo, nav }: { onDemo(): void; nav?: React.ReactNode }) {
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const sim = useStore((s) => s.simMinutes);
  const playing = useStore((s) => s.playing);
  const setPlaying = useStore((s) => s.setPlaying);
  const reset = useStore((s) => s.resetScenario);
  const setParentOpen = useStore((s) => s.setParentOpen);
  const health = useHealth();
  const liveOk = mode === "live" && health.data?.ready;
  const liveDown = mode === "live" && health.isError;

  return (
    <header className="relative z-30 flex h-12 shrink-0 items-center gap-3 border-b border-line bg-ink-900 px-3 sm:px-4">
      <div className="flex items-center gap-2.5">
        <Logo size={26} />
        <div className="hidden leading-none min-[420px]:block">
          <div className="text-[14px] font-bold tracking-[0.16em]">DRISHTI</div>
          <div className="mt-0.5 hidden text-[10px] whitespace-nowrap text-fg-3 xl:block">Winter visibility · Transport command</div>
        </div>
      </div>

      {nav && <div className="ml-1">{nav}</div>}
      <div className="mx-2 hidden h-6 w-px bg-line 2xl:block" />
      <div className="hidden items-center gap-2 text-[11.5px] whitespace-nowrap text-fg-2 2xl:flex">
        <span className="rounded-[4px] border border-warn/35 px-1.5 py-px font-mono text-[9.5px] font-semibold tracking-[0.08em] text-warn/90">
          SIMULATED OPERATIONS
        </span>
        <span>Sonipat, Haryana · 3 buses · 1 camera</span>
      </div>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <Tip side="bottom" label="Simulated morning clock driving bus positions (4× speed)">
          <div className="flex items-center rounded-md border border-line bg-ink-800">
            <span className="px-2 font-mono text-[12.5px] tnum text-fg" aria-label="Simulated time">
              {fmtTime(sim)} <span className="hidden text-fg-3 xl:inline">IST</span>
            </span>
            <button
              onClick={() => setPlaying(!playing)}
              className="grid size-7 place-items-center border-l border-line text-fg-2 hover:text-fg"
              aria-label={playing ? "Pause simulated clock" : "Play simulated clock"}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
            </button>
          </div>
        </Tip>

        <div role="radiogroup" aria-label="Data source" className="flex rounded-md border border-line bg-ink-800 p-0.5 text-[11px] font-semibold">
          {(["sample", "live"] as const).map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => mode !== m && setMode(m)}
              className={clsx("flex items-center gap-1.5 rounded px-2 py-1 tracking-wide", mode === m ? "bg-ink-600 text-fg" : "text-fg-3 hover:text-fg-2")}
              title={m === "live" ? `Call ${API_URL}` : "Replay outputs recorded from the real backend"}
            >
              {m === "live" && (
                <span
                  className={clsx("size-1.5 rounded-full", liveOk ? "bg-mint" : liveDown ? "bg-crit" : "bg-fg-3")}
                  aria-hidden
                />
              )}
              {m === "sample" ? "SAMPLE" : "LIVE"}
            </button>
          ))}
        </div>

        <button
          onClick={() => setParentOpen(true)}
          className="hidden items-center gap-1.5 rounded-md border border-line bg-ink-800 px-2.5 py-1.5 text-[12px] whitespace-nowrap text-fg-2 hover:text-fg sm:flex"
          aria-label="Parent view"
        >
          <Smartphone size={14} /> <span className="hidden xl:inline">Parent view</span>
        </button>
        <Tip side="bottom" label="Reset scenario, approvals and log">
          <button onClick={reset} className="hidden size-8 sm:grid place-items-center rounded-md border border-line bg-ink-800 text-fg-2 hover:text-fg" aria-label="Reset scenario">
            <RotateCcw size={14} />
          </button>
        </Tip>
        <button
          onClick={onDemo}
          className="flex items-center gap-1.5 rounded-md bg-ice px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap text-ink-900 hover:bg-[#7fe4f9]"
          aria-label="Guided demo"
        >
          <Clapperboard size={14} /> <span className="hidden md:inline">Guided demo</span>
        </button>
      </div>
    </header>
  );
}
