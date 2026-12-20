import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Activity, Camera, Clapperboard, ExternalLink, FlaskConical, History, Network, X } from "lucide-react";
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useReview, useReviewLog } from "./api/hooks";
import { CameraPanel } from "./components/CameraPanel";
import { DecisionCard, EventLog, FleetList } from "./components/FleetPanel";
import { InvestigationPanel } from "./components/InvestigationPanel";
import { ReviewDrawer } from "./components/ReviewDrawer";
import { TopBar } from "./components/TopBar";
import { TwinDock } from "./components/TwinDock";
import { Logo } from "./components/ui";
import { DemoController } from "./demo/DemoController";
import { useBroadcastDispatcher, useBroadcastParent } from "./lib/sync";
import { ParentApp } from "./parent/ParentApp";
import { NavTabs, type Route } from "./components/NavTabs";
import { RoadView } from "./road/RoadView";
import { useStore, type InspectorTab } from "./state/store";

const MapView = lazy(() => import("./components/MapView").then((m) => ({ default: m.MapView })));
const CorridorPanel = lazy(() => import("./components/CorridorPanel").then((m) => ({ default: m.CorridorPanel })));
const CorridorLegend = lazy(() => import("./components/CorridorPanel").then((m) => ({ default: m.CorridorLegend })));
const ResearchPanel = lazy(() => import("./components/ResearchPanel").then((m) => ({ default: m.ResearchPanel })));
const TimelinePanel = lazy(() => import("./components/TimelinePanel").then((m) => ({ default: m.TimelinePanel })));

class Boundary extends Component<{ children: ReactNode; label: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (this.state.err)
      return (
        <div className="m-3 rounded-md border border-crit/40 bg-crit/5 p-3 text-[12px] text-crit" role="alert">
          {this.props.label} failed to render: {this.state.err.message}
          <button className="ml-2 underline" onClick={() => this.setState({ err: null })}>
            Retry
          </button>
        </div>
      );
    return this.props.children;
  }
}

function useHashRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return hash.startsWith("#/parent") ? "parent" : hash.startsWith("#/dispatch") ? "dispatch" : "road";
}

function useIsMobile() {
  const q = "(max-width: 1023px)";
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return m;
}

function useSimClock() {
  const tick = useStore((s) => s.tick);
  useEffect(() => {
    const t = setInterval(() => tick(4 / 60 / 4), 250); // 4x real time
    return () => clearInterval(t);
  }, [tick]);
}

const TABS: { id: InspectorTab; label: string; icon: typeof Camera }[] = [
  { id: "camera", label: "Camera", icon: Camera },
  { id: "corridor", label: "Corridor", icon: Network },
  { id: "investigation", label: "Investigation", icon: Activity },
  { id: "timeline", label: "Timeline", icon: History },
  { id: "research", label: "Evidence", icon: FlaskConical },
];

function Inspector() {
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  const q = useReview();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Inspector" className="flex shrink-0 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              const i = TABS.findIndex((x) => x.id === tab);
              if (e.key === "ArrowRight") setTab(TABS[(i + 1) % TABS.length].id);
              if (e.key === "ArrowLeft") setTab(TABS[(i + TABS.length - 1) % TABS.length].id);
            }}
            className={clsx(
              "flex flex-1 items-center justify-center gap-1 border-b-2 py-2.5 text-[11px] font-medium",
              tab === t.id ? "border-ice text-fg" : "border-transparent text-fg-3 hover:text-fg-2",
            )}
          >
            <t.icon size={12} /> {t.label}
          </button>
        ))}
      </div>
      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <Boundary label="Inspector">
          {q.isError && !q.data ? (
            <div className="m-4 rounded-md border border-crit/40 bg-crit/5 p-3 text-[12.5px] text-crit" role="alert">
              <div className="font-semibold">Review request failed</div>
              <p className="mt-1 text-fg-2">{(q.error as Error).message}</p>
              <p className="mt-1 text-fg-3">No sample data is substituted in LIVE mode. Start the backend with python server.py, or switch to SAMPLE.</p>
              <button onClick={() => q.refetch()} className="mt-2 underline">
                Retry
              </button>
            </div>
          ) : tab === "camera" ? (
            <CameraPanel review={q.data} loading={q.isFetching} at={q.dataUpdatedAt} />
          ) : tab === "corridor" ? (
            <Suspense fallback={<div className="p-4 text-fg-3">Loading corridor…</div>}>
              <CorridorPanel />
            </Suspense>
          ) : tab === "investigation" ? (
            <InvestigationPanel review={q.data} />
          ) : tab === "timeline" ? (
            <Suspense fallback={<div className="p-4 text-fg-3">Loading timeline…</div>}>
              <TimelinePanel />
            </Suspense>
          ) : (
            <Suspense fallback={<div className="p-4 text-fg-3">Loading evidence…</div>}>
              <ResearchPanel />
            </Suspense>
          )}
        </Boundary>
      </div>
    </div>
  );
}

function CommandCentre() {
  const q = useReview();
  const review = q.isError ? undefined : q.data;
  const parentOpen = useStore((s) => s.parentOpen);
  const setParentOpen = useStore((s) => s.setParentOpen);
  const setDemo = useStore((s) => s.setDemoActive);
  const isMobile = useIsMobile();
  const setDrawer = useStore((s) => s.setDrawer);
  const approval = useStore((s) => s.approval);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <TopBar onDemo={() => setDemo(true)} nav={<NavTabs route="dispatch" />} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-16 lg:flex-row lg:overflow-hidden lg:pb-0">
        {/* Left: decision + fleet */}
        <aside className="order-2 flex shrink-0 flex-col border-line bg-ink-900 lg:order-1 lg:w-[316px] lg:border-r">
          <div className="scroll-thin lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            <DecisionCard review={review} loading={q.isFetching} failed={q.isError} />
            <FleetList review={review} />
            <EventLog />
          </div>
          <footer className="hidden items-center gap-2 border-t border-line px-4 py-2.5 text-[10.5px] text-fg-3 lg:flex">
            <Logo size={16} /> Arctic_FROGs · AWS × WeMakeDevs Winter Hacks 2026
          </footer>
        </aside>

        {/* Centre: map + twin */}
        <div className="order-1 shrink-0 lg:hidden">
          <div className="relative h-[52dvh]">
            <Boundary label="Map">
              <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-fg-3">Loading map…</div>}>
                {isMobile && <MapView review={review} />}
              </Suspense>
            </Boundary>
          </div>
          <div className="border-b border-line p-2">
            <TwinDock review={review} loading={q.isFetching} />
          </div>
        </div>
        <main className="relative order-1 hidden shrink-0 lg:order-2 lg:block lg:h-auto lg:min-w-0 lg:flex-1">
          <Boundary label="Map">
            <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-fg-3">Loading map…</div>}>
              {!isMobile && <MapView review={review} />}
            </Suspense>
          </Boundary>
          <div className="pointer-events-none absolute inset-x-2 bottom-2 z-20 sm:inset-x-3 sm:bottom-3 xl:right-auto xl:left-3 xl:w-[min(760px,calc(100%-24px))]">
            <TwinDock review={review} loading={q.isFetching} />
          </div>
          <div className="pointer-events-none absolute top-3 left-3 z-10 hidden space-y-2 sm:block">
            <div className="rounded-md border border-line bg-ink-900/90 px-2.5 py-1.5">
              <div className="font-mono text-[10px] text-fg-3">ROADS © OPENSTREETMAP · ROUTES, STOPS, SCHOOL FICTITIOUS</div>
            </div>
            <Suspense fallback={null}>
              <CorridorLegend />
            </Suspense>
          </div>
        </main>

        {/* Right: inspector */}
        <aside className="order-3 flex shrink-0 flex-col border-line bg-ink-900 lg:w-[400px] lg:border-l xl:w-[420px]">
          <Inspector />
        </aside>
      </div>

      {isMobile && review?.action === "REQUEST_REVIEW" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink-900/95 p-2.5 lg:hidden">
          <button
            onClick={() => setDrawer(true)}
            className={clsx(
              "w-full rounded-md py-2.5 text-[14px] font-semibold",
              approval.state === "approved" ? "border border-mint/40 text-mint" : review.status === "RED" ? "bg-crit text-ink-900" : "bg-warn text-ink-900",
            )}
          >
            {approval.state === "approved" ? `Delay preview approved · ${approval.delay} min` : `Review ${review.affected.length} departures`}
          </button>
        </div>
      )}
      <ReviewDrawer review={review} />

      <AnimatePresence>
        {parentOpen && (
          <motion.div
            className="fixed inset-0 z-[55] flex items-center justify-center bg-ink-950/70 p-4 lg:justify-end lg:pr-[120px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setParentOpen(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="relative"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center justify-between text-[12px] text-fg-2">
                <span>Parent phone · preview</span>
                <span className="flex items-center gap-3">
                  <a href="#/parent?follow=1" target="_blank" className="flex items-center gap-1 hover:text-fg">
                    Open in new tab <ExternalLink size={12} />
                  </a>
                  <button onClick={() => setParentOpen(false)} aria-label="Close parent preview" className="hover:text-fg">
                    <X size={16} />
                  </button>
                </span>
              </div>
              <div className="h-[min(720px,82dvh)] w-[min(360px,90vw)] overflow-hidden rounded-[36px] border-[10px] border-[#1a2533] bg-black shadow-2xl" role="dialog" aria-label="Parent phone preview">
                <ParentApp framed />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ParentRoute({ standalone }: { standalone: boolean }) {
  return (
    <div className="flex h-dvh flex-col bg-ink-900">
      {!standalone && (
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-3">
          <Logo size={24} />
          <NavTabs route="parent" />
        </header>
      )}
      <div className="mx-auto min-h-0 w-full max-w-[480px] flex-1">
        <ParentApp />
      </div>
    </div>
  );
}

function RoadRoute() {
  const q = useReview();
  return (
    <div className="flex h-dvh flex-col">
      <header className="relative z-20 flex h-12 shrink-0 items-center gap-2.5 border-b border-line bg-ink-900 px-3">
        <Logo size={24} />
        <div className="hidden leading-none min-[420px]:block">
          <div className="text-[13.5px] font-bold tracking-[0.16em]">MargDrishti</div>
          <div className="mt-0.5 hidden text-[10px] text-fg-3 md:block">Intelligence for the road ahead</div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <NavTabs route="road" />
          <button
            onClick={() => useStore.getState().setDemoActive(true)}
            className="flex items-center gap-1.5 rounded-md bg-ice px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap text-ink-900 hover:bg-[#7fe4f9]"
            aria-label="Guided demo"
          >
            <Clapperboard size={14} /> <span className="hidden md:inline">Guided demo</span>
          </button>
        </div>
      </header>
      <main className="relative min-h-0 flex-1">
        <Boundary label="Road view">
          <RoadView review={q.isError ? undefined : q.data} loading={q.isFetching} />
        </Boundary>
      </main>
    </div>
  );
}

/** Shared engine for every view in this tab: clock, review logging, cross-tab sync. */
function Shell({ children, follower }: { children: ReactNode; follower: boolean }) {
  useSimClock();
  const q = useReview();
  useReviewLog(q);
  const demo = useStore((s) => s.demoActive);
  const setDemo = useStore((s) => s.setDemoActive);
  return (
    <>
      {follower ? <Follower /> : <Leader />}
      {children}
      {!follower && <DemoController active={demo} onExit={() => setDemo(false)} />}
    </>
  );
}
function Leader() {
  useBroadcastDispatcher();
  return null;
}
function Follower() {
  useBroadcastParent();
  return null;
}

export default function App() {
  const route = useHashRoute();
  // A parent page opened in a separate tab follows the dispatcher tab.
  const [standaloneParent] = useState(() => window.location.hash.startsWith("#/parent") && window.location.hash.includes("follow"));
  return (
    <Shell follower={standaloneParent}>
      {route === "parent" ? <ParentRoute standalone={standaloneParent} /> : route === "dispatch" ? <CommandCentre /> : <RoadRoute />}
    </Shell>
  );
}
