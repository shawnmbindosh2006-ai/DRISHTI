import clsx from "clsx";
import { Clock, Eye, Layers3, ScanLine } from "lucide-react";
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ReviewResponse, TestHazeResult } from "../api/types";
import { CAMERA } from "../data/network";
import { BANDS, STATUS_META, reasonText } from "../lib/status";
import { useStore } from "../state/store";
import { Kv, Section, SimTag, Skeleton, StatusBadge, Tip } from "./ui";

export function CompareSlider({ review }: { review?: ReviewResponse }) {
  const view = useStore((s) => s.cameraView);
  const setView = useStore((s) => s.setCameraView);
  const [split, setSplit] = useState(0.5);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const move = useCallback((x: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setSplit(Math.max(0, Math.min(1, (x - r.left) / r.width)));
  }, []);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") setSplit((s) => Math.max(0, s - 0.05));
    if (e.key === "ArrowRight") setSplit((s) => Math.min(1, s + 0.05));
  };
  const unknown = review?.status === "UNKNOWN";

  return (
    <div>
      <div className="mb-2 flex items-center gap-1" role="tablist" aria-label="Camera image view">
        {(
          [
            ["compare", "Reference ↔ current", ScanLine],
            ["current", "Current", Eye],
            ["depth", "DA3 depth", Layers3],
          ] as const
        ).map(([v, label, Icon]) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={clsx(
              "flex items-center gap-1.5 rounded px-2 py-1 text-[11.5px] font-medium",
              view === v ? "bg-ink-600 text-fg" : "text-fg-3 hover:text-fg-2",
            )}
          >
            <Icon size={12} /> {label}
          </button>
        ))}
      </div>
      <div
        ref={box}
        className={clsx("relative aspect-[16/9] w-full overflow-hidden rounded-md border bg-black select-none", unknown ? "border-dashed border-unknown/60" : "border-line")}
        onPointerDown={(e: PointerEvent) => {
          if (view !== "compare") return;
          drag.current = true;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          move(e.clientX);
        }}
        onPointerMove={(e) => drag.current && move(e.clientX)}
        onPointerUp={() => (drag.current = false)}
      >
        {!review?.image ? (
          <Skeleton className="absolute inset-0 rounded-none" />
        ) : view === "depth" ? (
          <>
            <img src={review.depth} alt="Depth Anything 3 relative depth map of the camera scene" className="absolute inset-0 size-full object-cover [image-rendering:auto]" style={{ filter: "url(#depth-ramp)" }} />
            <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded bg-black/70 px-2 py-1 text-[10px] text-fg-2">
              <span>near</span>
              <span className="h-1.5 w-20 rounded" style={{ background: "linear-gradient(90deg,#0b1f3a,#2a8aa3,#c9f3ff)" }} />
              <span>far</span>
            </div>
          </>
        ) : (
          <>
            <img src={review.image} alt={`Current ${CAMERA.id} frame`} className="absolute inset-0 size-full object-cover" draggable={false} />
            {view === "compare" && (
              <>
                <img
                  src={review.reference}
                  alt="Clear-weather reference frame"
                  className="absolute inset-0 size-full object-cover"
                  style={{ clipPath: `inset(0 ${100 - split * 100}% 0 0)` }}
                  draggable={false}
                />
                <div className="absolute inset-y-0 w-px bg-white/80" style={{ left: `${split * 100}%` }} />
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Comparison divider"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(split * 100)}
                  onKeyDown={onKey}
                  className="absolute top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border border-white/80 bg-ink-900/80 text-[10px] text-white"
                  style={{ left: `${split * 100}%` }}
                >
                  ⇆
                </div>
                <span className="absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-fg">REFERENCE</span>
                <span className="absolute top-2 right-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-fg">CURRENT</span>
              </>
            )}
          </>
        )}
        {unknown && view !== "depth" && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pt-6 pb-2 text-[11.5px] text-unknown">
            ⚠ {reasonText(review!.reason)} — frame rejected before classification
          </div>
        )}
      </div>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="depth-ramp">
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.04 0.16 0.79" />
            <feFuncG type="table" tableValues="0.12 0.54 0.95" />
            <feFuncB type="table" tableValues="0.23 0.64 1" />
          </feComponentTransfer>
        </filter>
      </svg>
    </div>
  );
}

export function RetentionBars({ review }: { review?: ReviewResponse }) {
  const r = review?.retention ?? [];
  const unknown = review?.status === "UNKNOWN";
  return (
    <div className="space-y-2.5">
      {BANDS.map((band, i) => {
        const v = r[i];
        return (
          <div key={band}>
            <div className="mb-1 flex items-baseline justify-between text-[12px]">
              <span className="text-fg-2">
                {band} landmarks <span className="text-fg-3">· {["closest band", "mid-distance", "farthest band"][i]}</span>
              </span>
              <span className="font-mono text-[12px] tnum">{v === undefined ? (unknown ? "—" : "") : `${Math.round(v * 100)}%`}</span>
            </div>
            <div className={clsx("relative h-2 overflow-hidden rounded-sm bg-ink-600", unknown && "hatch")}>
              {v !== undefined && (
                <div
                  className="h-full rounded-sm transition-[width] duration-500 ease-out"
                  style={{ width: `${v * 100}%`, background: v > 0.5 ? "var(--c-ok)" : v > 0.2 ? "var(--c-warn)" : "var(--c-crit)" }}
                />
              )}
            </div>
          </div>
        );
      })}
      <p className="text-[11px] leading-relaxed text-fg-3">
        Edge contrast kept relative to the clear reference. Fog removes far detail first; a dirty lens or exposure change hits every band.
      </p>
    </div>
  );
}

function Details({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="text-[11.5px] text-ice hover:underline">
        {open ? "Hide technical details" : "Show technical details"}
      </button>
      {open && <div className="mt-1 divide-y divide-line/60">{children}</div>}
    </div>
  );
}

export function CameraPanel({ review, loading, at }: { review?: ReviewResponse & { sampleDensity?: number }; loading: boolean; at?: number }) {
  const mode = useStore((s) => s.mode);
  const scenario = useStore((s) => s.scenario);
  const haze = review?.trace.find((t) => t.tool === "test_haze")?.result as TestHazeResult | undefined;
  const cam = review?.trace.find((t) => t.tool === "check_camera")?.result as { age_seconds: number } | undefined;
  return (
    <div>
      <Section
        title={
          <span className="flex items-center gap-2">
            {CAMERA.id} · {CAMERA.label}
          </span>
        }
        right={<SimTag>SYNTHETIC SCENE</SimTag>}
      >
        <CompareSlider review={review} />
        {review?.sampleDensity !== undefined && mode === "sample" && scenario !== "clear" && (
          <p className="mt-1.5 font-mono text-[10.5px] text-fg-3">SAMPLE · nearest recorded backend output at density {review.sampleDensity.toFixed(2)}</p>
        )}
      </Section>
      <Section title="Visibility" right={review && <StatusBadge status={review.status} />}>
        {review ? (
          <>
            <p className="mb-3 text-[12.5px] leading-relaxed text-fg-2">{STATUS_META[review.status].desc}</p>
            <RetentionBars review={review} />
          </>
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
      </Section>
      <Section title="Can we trust this image?">
        {review ? (
          <div className="divide-y divide-line/60">
            <Kv k="Camera health" v={<span className={review.status === "UNKNOWN" ? "text-unknown" : "text-mint"}>{reasonText(review.reason)}</span>} />
            <Kv k="Looks like fog?" v={haze ? (haze.favours_depth ? "Yes, far objects fade first" : "No") : "Not checked"} />
          </div>
        ) : null}
        {review && (
          <Details>
            <Kv
              k={<Tip label="test_haze compares depth-dependent attenuation with uniform contrast loss">Depth pattern fit</Tip>}
              v={haze ? (haze.favours_depth ? "Matches haze physics" : "Does not match haze") : "Not run"}
            />
            {haze && <Kv k="Fit error · depth vs uniform" v={`${haze.depth_error.toFixed(3)} vs ${haze.uniform_error.toFixed(3)}`} mono />}
            <Kv k="Frame age" v={cam ? `${cam.age_seconds} s` : "—"} mono />
            <Kv
              k={<span className="flex items-center gap-1"><Clock size={11} /> Observed</span>}
              v={at ? new Date(at).toLocaleTimeString("en-IN", { hour12: false }) : "—"}
              mono
            />
            <Kv k="Planner" v={review.planner} mono />
            <Kv k="Source" v={`${review.source}${mode === "sample" ? " · recorded" : " · live API"}`} mono />
          </Details>
        )}
        {!review && (
          <Skeleton className="h-28 w-full" />
        )}
        {loading && <p className="mt-2 font-mono text-[10.5px] text-ice">● awaiting /v1/review</p>}
      </Section>
    </div>
  );
}
