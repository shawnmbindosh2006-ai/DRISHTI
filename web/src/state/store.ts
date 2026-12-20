import { create } from "zustand";
import type { ApproveResponse, DataMode, ReviewResponse, Scenario, Status } from "../api/types";

export type InspectorTab = "camera" | "corridor" | "investigation" | "timeline" | "research";

export interface LogEvent {
  id: number;
  at: number; // simulated minutes
  wall: number; // Date.now()
  kind: "status" | "review" | "approval" | "camera" | "system" | "error";
  status?: Status;
  text: string;
}

export type ApprovalState =
  | { state: "idle" }
  | { state: "pending"; incident: string; delay: number }
  | { state: "approved"; incident: string; delay: number; response: ApproveResponse; wall: number; sim: number }
  | { state: "error"; incident: string; delay: number; message: string };

export interface Preset {
  id: string;
  label: string;
  scenario: Scenario;
  density: number;
  hint: string;
}

export const PRESETS: Preset[] = [
  { id: "clear", label: "Clear morning", scenario: "fog", density: 0, hint: "Reference conditions" },
  { id: "light", label: "Light fog", scenario: "fog", density: 0.15, hint: "Density 0.15" },
  { id: "moderate", label: "Moderate fog", scenario: "fog", density: 0.4, hint: "Density 0.40" },
  { id: "dense", label: "Dense fog", scenario: "fog", density: 0.85, hint: "Density 0.85" },
  { id: "sudden", label: "Sudden drop", scenario: "fog", density: 0.95, hint: "Jump to 0.95" },
  { id: "blocked", label: "Camera obstruction", scenario: "blocked", density: 0, hint: "Lens covered" },
  { id: "partial", label: "Partial cover", scenario: "partial", density: 0.5, hint: "Third of frame covered" },
  { id: "blur", label: "Blurred camera", scenario: "blur", density: 0, hint: "Defocused lens" },
  { id: "glare", label: "Glare", scenario: "glare", density: 0.4, hint: "Overexposed" },
  { id: "stale", label: "Stale feed", scenario: "stale", density: 0, hint: "Frame 120 s old" },
  { id: "recovery", label: "Visibility recovery", scenario: "fog", density: 0.05, hint: "Back to 0.05" },
];

const initialMode = ((import.meta.env.VITE_DEFAULT_MODE as string | undefined) === "live" ? "live" : "sample") as DataMode;

interface State {
  mode: DataMode;
  scenario: Scenario;
  density: number;
  presetId: string | null;
  cameraSelected: boolean;
  focusBus: string | null;
  tab: InspectorTab;
  drawerOpen: boolean;
  parentOpen: boolean;
  approval: ApprovalState;
  /** Last review the dispatcher saw; mirrored to the parent view. */
  lastReview: ReviewResponse | null;
  /** Last confirmed AMBER/RED decision. Camera faults (UNKNOWN) never clear it; only a usable GREEN does. */
  latched: { status: "AMBER" | "RED"; affected: string[]; at: number } | null;
  events: LogEvent[];
  simMinutes: number;
  playing: boolean;
  lang: "en" | "hi";
  cameraView: "compare" | "current" | "depth";
  travelMode: "bus" | "car" | "cycle" | "walk";
  whyOpen: boolean;
  budget: number;
  corridorAgree: boolean;
  focusSegment: string | null;
  setBudget(b: number): void;
  setCorridorAgree(v: boolean): void;
  setFocusSegment(s: string | null): void;
  demoActive: boolean;
  setTravelMode(m: "bus" | "car" | "cycle" | "walk"): void;
  setWhyOpen(o: boolean): void;
  setDemoActive(o: boolean): void;
  setCameraView(v: "compare" | "current" | "depth"): void;
  setMode(m: DataMode): void;
  setScenario(s: Scenario, density?: number, presetId?: string | null): void;
  setDensity(d: number): void;
  selectCamera(on: boolean): void;
  setFocusBus(id: string | null): void;
  setTab(t: InspectorTab): void;
  setDrawer(open: boolean): void;
  setParentOpen(open: boolean): void;
  setApproval(a: ApprovalState): void;
  setLastReview(r: ReviewResponse | null): void;
  log(e: Omit<LogEvent, "id" | "at" | "wall">): void;
  tick(dtMinutes: number): void;
  setPlaying(p: boolean): void;
  setSim(m: number): void;
  setLang(l: "en" | "hi"): void;
  resetScenario(): void;
}

let nextId = 1;
export const SIM_START = 6 * 60 + 32;
export const SIM_END = 7 * 60 + 8;

export const useStore = create<State>((set, get) => ({
  mode: initialMode,
  scenario: "fog",
  density: 0,
  presetId: "clear",
  cameraSelected: true,
  focusBus: null,
  tab: "camera",
  drawerOpen: false,
  parentOpen: false,
  approval: { state: "idle" },
  lastReview: null,
  latched: null,
  events: [],
  simMinutes: SIM_START,
  playing: true,
  lang: "en",
  cameraView: "compare",
  travelMode: "car",
  whyOpen: false,
  budget: 1,
  corridorAgree: false,
  focusSegment: null,
  setBudget: (budget) => set({ budget }),
  setCorridorAgree: (corridorAgree) => set({ corridorAgree }),
  setFocusSegment: (focusSegment) => set({ focusSegment }),
  demoActive: false,
  setTravelMode: (travelMode) => set({ travelMode }),
  setWhyOpen: (whyOpen) => set({ whyOpen }),
  setDemoActive: (demoActive) => set({ demoActive }),
  setCameraView: (cameraView) => set({ cameraView }),
  setMode: (mode) => {
    set({ mode, approval: { state: "idle" }, drawerOpen: false });
    get().log({ kind: "system", text: mode === "live" ? "Switched to LIVE backend" : "Switched to SAMPLE recordings" });
  },
  setScenario: (scenario, density, presetId = null) =>
    set((s) => ({ scenario, density: density ?? s.density, presetId })),
  setDensity: (density) => set({ density, presetId: null, scenario: get().scenario === "fog" || get().scenario === "partial" || get().scenario === "glare" ? get().scenario : "fog" }),
  selectCamera: (cameraSelected) => set({ cameraSelected }),
  setFocusBus: (focusBus) => set({ focusBus }),
  setTab: (tab) => set({ tab }),
  setDrawer: (drawerOpen) => set({ drawerOpen }),
  setParentOpen: (parentOpen) => set({ parentOpen }),
  setApproval: (approval) => set({ approval }),
  setLastReview: (lastReview) =>
    set((s) => ({
      lastReview,
      latched:
        !lastReview || lastReview.status === "UNKNOWN"
          ? s.latched
          : lastReview.status === "GREEN"
            ? null
            : { status: lastReview.status as "AMBER" | "RED", affected: lastReview.affected, at: s.simMinutes },
    })),
  log: (e) =>
    set((s) => ({ events: [{ ...e, id: nextId++, at: s.simMinutes, wall: Date.now() }, ...s.events].slice(0, 60) })),
  tick: (dt) =>
    set((s) => {
      if (!s.playing) return s;
      let m = s.simMinutes + dt;
      if (m > SIM_END) m = SIM_START;
      return { simMinutes: m };
    }),
  setPlaying: (playing) => set({ playing }),
  setSim: (simMinutes) => set({ simMinutes }),
  setLang: (lang) => set({ lang }),
  resetScenario: () =>
    set({
      scenario: "fog",
      density: 0,
      presetId: "clear",
      approval: { state: "idle" },
      drawerOpen: false,
      parentOpen: false,
      simMinutes: SIM_START,
      events: [],
      latched: null,
      lastReview: null,
      tab: "camera",
      focusBus: null,
      cameraSelected: true,
      whyOpen: false,
      budget: 1,
      corridorAgree: false,
      focusSegment: null,
    }),
}));

export const approvedDelay = (a: ApprovalState, bus: string) =>
  a.state === "approved" && a.response.affected.includes(bus) ? a.delay : 0;
