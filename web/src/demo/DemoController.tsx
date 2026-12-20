import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Hand, Pause, Play, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "../state/store";

type MapApi = { overview(): void; focusS1(): void };
const map = () => (window as unknown as { __drishtiMap?: MapApi }).__drishtiMap;

interface Step {
  title: string;
  caption: string;
  ms: number;
  run?: () => void | (() => void);
  /** Waits for a human action instead of a timer. */
  waitFor?: "approval";
}

function rampDensity(to: number, ms: number) {
  const from = useStore.getState().density;
  const start = performance.now();
  let raf = 0;
  const step = (t: number) => {
    const k = Math.min(1, (t - start) / ms);
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    const v = Math.round((from + (to - from) * e) * 20) / 20;
    if (v !== useStore.getState().density) useStore.getState().setDensity(v);
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

const S = () => useStore.getState();

export const STEPS: Step[] = [
  {
    title: "Transport command centre",
    caption: "06:32 in Sonipat. Three simulated school buses head for one school. A single roadside camera, CAM-01, watches segment S1.",
    ms: 6000,
    run: () => {
      S().resetScenario();
      S().setPlaying(true);
      map()?.overview();
    },
  },
  {
    title: "Normal operations",
    caption: "Clear morning. The backend reports low attenuation and asks for nothing. Buses follow the simulated timetable.",
    ms: 5000,
    run: () => S().setScenario("fog", 0, "clear"),
  },
  {
    title: "Select the roadside camera",
    caption: "The camera panel shows the clear reference beside the live frame. Drag the divider to compare.",
    ms: 5500,
    run: () => {
      S().selectCamera(true);
      S().setTab("camera");
      S().setCameraView("compare");
      map()?.focusS1();
    },
  },
  {
    title: "Depth Anything 3",
    caption: "DA3 estimated relative depth for this scene once, at calibration. Fog attenuates light exponentially with that depth.",
    ms: 5500,
    run: () => S().setCameraView("depth"),
  },
  {
    title: "Fog rolls in",
    caption: "The digital twin raises fog density. Every reading comes back from the real model through /v1/review.",
    ms: 7500,
    run: () => {
      S().setCameraView("compare");
      return rampDensity(0.85, 6500);
    },
  },
  {
    title: "Distant landmarks disappear first",
    caption: "Near landmarks keep about 61% of their contrast. Far landmarks keep about 8%. That depth pattern is the signature of haze.",
    ms: 6500,
    run: () => S().setCameraView("current"),
  },
  {
    title: "Affected road segment",
    caption: "S1 is flagged. Its stops are marked on the map and the status is shown with icons and patterns, not colour alone.",
    ms: 5500,
    run: () => map()?.focusS1(),
  },
  {
    title: "Which buses are exposed",
    caption: "BUS-7 and BUS-9 travel S1. BUS-2 uses the Hill bypass (S4) and is not flagged, even during a severe incident.",
    ms: 6000,
    run: () => {
      map()?.overview();
      S().setFocusBus("BUS-2");
    },
  },
  {
    title: "AI investigation",
    caption: "Four read-only tools check the camera, test fog against a camera fault, trace routes and run a counterfactual. No tool can act.",
    ms: 8000,
    run: () => {
      S().setFocusBus(null);
      S().setTab("investigation");
    },
  },
  {
    title: "Dispatcher decides",
    caption: "Pick a delay, then click Approve. The demo continues when a human approves.",
    ms: 0,
    waitFor: "approval",
    run: () => S().setDrawer(true),
  },
  {
    title: "Parent notification preview",
    caption: "The backend returns an English and Hindi preview. It is marked preview-only. Nothing is sent.",
    ms: 7000,
    run: () => {
      S().setDrawer(false);
      S().setParentOpen(true);
    },
  },
  {
    title: "Camera obstruction",
    caption: "Now the lens is covered. A black frame could look like 'no fog'. DRISHTI refuses to guess.",
    ms: 6000,
    run: () => {
      S().setParentOpen(false);
      S().setTab("camera");
      S().setScenario("blocked", 0, "blocked");
    },
  },
  {
    title: "Uncertainty handling",
    caption: "Status is UNKNOWN, the investigation stops at check_camera, and approval is disabled until someone verifies the camera.",
    ms: 6500,
    run: () => S().setTab("investigation"),
  },
  {
    title: "Recovery, over time",
    caption: "The timeline shows the warning stays latched through the outage and only clears after three low-attenuation samples.",
    ms: 8000,
    run: () => {
      S().setScenario("fog", 0.05, "recovery");
      S().setTab("timeline");
    },
  },
];

export function DemoController({ active, onExit }: { active: boolean; onExit(): void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const cleanup = useRef<void | (() => void)>(undefined);
  const approval = useStore((s) => s.approval);
  const step = STEPS[i];

  const go = useCallback((n: number) => setI(Math.max(0, Math.min(STEPS.length - 1, n))), []);

  useEffect(() => {
    if (!active) return;
    setI(0);
    setPaused(false);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    if (typeof cleanup.current === "function") cleanup.current();
    cleanup.current = STEPS[i].run?.();
  }, [active, i, run]);

  useEffect(() => {
    if (!active || paused || step.waitFor || i === STEPS.length - 1) return;
    const t = setTimeout(() => go(i + 1), step.ms);
    return () => clearTimeout(t);
  }, [active, paused, i, step, go, run]);

  useEffect(() => {
    if (active && step.waitFor === "approval" && approval.state === "approved") {
      const t = setTimeout(() => go(i + 1), 1600);
      return () => clearTimeout(t);
    }
  }, [active, step, approval, i, go]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") go(i + 1);
      if (e.key === "ArrowLeft") go(i - 1);
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, i, go]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="pointer-events-auto fixed bottom-4 left-4 z-[60] w-[min(440px,calc(100vw-2rem))] lg:top-[60px] lg:bottom-auto lg:left-[332px] rounded-lg border border-ice/40 bg-ink-950/95 shadow-2xl"
          role="region"
          aria-label="Guided demonstration"
        >
          <div className="flex h-1 overflow-hidden rounded-t-lg bg-ink-700">
            {STEPS.map((_, k) => (
              <div key={k} className={clsx("flex-1 border-r border-ink-950", k <= i ? "bg-ice" : "")} />
            ))}
          </div>
          <div className="px-4 pt-3 pb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10.5px] text-ice">
                {String(i + 1).padStart(2, "0")}/{STEPS.length}
              </span>
              <span className="font-mono text-[9.5px] tracking-wide text-warn/90">SIMULATED DATA</span>
              <button onClick={onExit} className="ml-auto text-fg-3 hover:text-fg" aria-label="Exit demo">
                <X size={15} />
              </button>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={i} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.25 }}>
                <h2 className="mt-1.5 text-[16px] font-semibold">{step.title}</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-fg-2">{step.caption}</p>
                {step.waitFor === "approval" && approval.state !== "approved" && (
                  <p className="mt-2 flex items-center gap-1.5 text-[12px] text-warn">
                    <Hand size={13} /> Waiting for the dispatcher's click
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
            <div className="mt-3 flex items-center gap-1.5">
              <button onClick={() => go(i - 1)} className="grid size-8 place-items-center rounded border border-line text-fg-2 hover:text-fg" aria-label="Previous step">
                <ChevronLeft size={15} />
              </button>
              <button onClick={() => setPaused(!paused)} className="grid size-8 place-items-center rounded border border-line text-fg-2 hover:text-fg" aria-label={paused ? "Resume" : "Pause"}>
                {paused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button onClick={() => go(i + 1)} className="grid size-8 place-items-center rounded border border-line text-fg-2 hover:text-fg" aria-label="Next step">
                <ChevronRight size={15} />
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  setI(0);
                  setRun((r) => r + 1);
                }}
                className="ml-auto flex items-center gap-1.5 rounded border border-line px-2.5 py-1.5 text-[11.5px] text-fg-2 hover:text-fg"
              >
                <RotateCcw size={12} /> Replay
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
