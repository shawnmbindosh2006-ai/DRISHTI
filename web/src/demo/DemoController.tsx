import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Hand, Pause, Play, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "../state/store";

type MapApi = { overview(): void; focusS1(): void };
const map = () => (window as unknown as { __margdrishtiMap?: MapApi }).__margdrishtiMap;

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

const go = (hash: string) => {
  if (window.location.hash !== hash) window.location.hash = hash;
};

export const STEPS: Step[] = [
  {
    title: "A commuter on Canal Road",
    caption: "06:32, Sonipat. A roadside camera ahead watches this stretch. Right now it sees clearly.",
    ms: 6000,
    run: () => {
      S().resetScenario();
      go("#/");
      S().setTravelMode("car");
      S().setPlaying(true);
    },
  },
  {
    title: "Fog rolls in",
    caption: "The camera's view fades. Every reading comes back from the real vision model, not from the slider.",
    ms: 8000,
    run: () => rampDensity(0.85, 7000),
  },
  {
    title: "A warning anyone can read",
    caption: "Plain words, the distance, and what to do. It can also speak, in English or Hindi.",
    ms: 6500,
  },
  {
    title: "How it knows",
    caption: "It compares today's frame with a clear-day photo. Far landmarks fade first, so this is fog, not a dirty lens.",
    ms: 8000,
    run: () => {
      S().setCameraView("compare");
      S().setWhyOpen(true);
    },
  },
  {
    title: "The school dispatcher",
    caption: "BUS-7 and BUS-9 use the foggy road. BUS-2 takes the bypass and is not flagged.",
    ms: 7000,
    run: () => {
      S().setWhyOpen(false);
      go("#/dispatch");
      setTimeout(() => map()?.focusS1(), 600);
    },
  },
  {
    title: "AI investigation, read-only",
    caption: "Four tools check the camera, test fog against a fault, trace the routes and run a what-if. None of them can act.",
    ms: 8000,
    run: () => S().setTab("investigation"),
  },
  {
    title: "The whole corridor",
    caption: "Five cameras over four roads. On S1 two cameras disagree — the clear one does not win. S2 went blind after a warning, S4 is stale.",
    ms: 8500,
    run: () => {
      S().setTab("corridor");
      map()?.overview();
    },
  },
  {
    title: "Where to send one inspection",
    caption: "The optimiser clears the most pickups per slot, counting each bus once. A second slot would add BUS-2 and one more pickup.",
    ms: 7500,
    run: () => {
      S().setTab("corridor");
      S().setFocusSegment("S1");
    },
  },
  {
    title: "Measured, not asserted",
    caption: "A camera gain change mimics fog. Fitting it out cut errors from 24 to 8 across 278 scored synthetic frames.",
    ms: 8000,
    run: () => {
      S().setFocusSegment(null);
      S().setTab("research");
    },
  },
  {
    title: "A human decides",
    caption: "Pick a delay and click Approve. The demo continues after the dispatcher's click.",
    ms: 0,
    waitFor: "approval",
    run: () => {
      S().setTab("camera");
      S().setDrawer(true);
    },
  },
  {
    title: "Parents are told",
    caption: "The backend returns an English and Hindi message. Here it is a preview: nothing is sent.",
    ms: 7000,
    run: () => {
      S().setDrawer(false);
      S().setParentOpen(true);
    },
  },
  {
    title: "The bus driver's screen",
    caption: "The driver sees the fog ahead and the new pickup time approved by the school.",
    ms: 7000,
    run: () => {
      S().setParentOpen(false);
      go("#/");
      S().setTravelMode("bus");
    },
  },
  {
    title: "Camera blocked",
    caption: "If the lens is covered, MargDrishti says it can't see. It keeps the earlier warning and never shows 'clear'.",
    ms: 7500,
    run: () => S().setScenario("blocked", 0, "blocked"),
  },
  {
    title: "Fog lifts",
    caption: "Once usable frames read clear again, the warning clears. Roadside cameras, plain warnings, a human in charge.",
    ms: 8000,
    run: () => {
      S().setTravelMode("walk");
      S().setScenario("fog", 0.05, "recovery");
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
