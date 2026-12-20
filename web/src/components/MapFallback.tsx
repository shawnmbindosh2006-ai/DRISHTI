import type { ReviewResponse } from "../api/types";
import { BOUNDS, BUSES, CAMERA, SCHOOL, SEGMENTS, STOPS, busPath, type LngLat } from "../data/network";
import { STATUS_META } from "../lib/status";
import { useStore } from "../state/store";

/** Local SVG schematic used when WebGL is unavailable. Same coordinates, no tiles. */
export function MapFallback({ review, reason }: { review: ReviewResponse | undefined; reason: string }) {
  const density = useStore((s) => s.density);
  const W = 1000;
  const H = 640;
  const [[x0, y0], [x1, y1]] = BOUNDS;
  const pad = 70;
  const sx = (W - 2 * pad) / (x1 - x0);
  const sy = (H - 2 * pad) / (y1 - y0);
  const s = Math.min(sx, sy);
  const proj = ([x, y]: LngLat) => [pad + (x - x0) * s, H - pad - (y - y0) * s] as const;
  const d = (c: LngLat[]) => c.map((p, i) => `${i ? "L" : "M"}${proj(p).join(",")}`).join(" ");
  const status = review?.status ?? "GREEN";
  const alert = review?.action === "REQUEST_REVIEW" || status === "UNKNOWN";
  const [cx, cy] = proj(CAMERA.pos);
  return (
    <div className="absolute inset-0 bg-ink-900">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Schematic transport map">
        <defs>
          <radialGradient id="fog">
            <stop offset="0" stopColor="#dfe8f1" stopOpacity={0.45 * density} />
            <stop offset="1" stopColor="#dfe8f1" stopOpacity="0" />
          </radialGradient>
        </defs>
        {Object.values(SEGMENTS).map((g) => (
          <path key={g.id} d={d(g.coords)} stroke="#2A405A" strokeWidth={9} fill="none" strokeLinecap="round" />
        ))}
        {alert && (
          <path
            d={d(SEGMENTS.S1.coords)}
            stroke={STATUS_META[status].color}
            strokeWidth={6}
            fill="none"
            strokeDasharray={status === "UNKNOWN" ? "6 6" : undefined}
          />
        )}
        {BUSES.map((b, i) => (
          <path key={b.id} d={d(busPath(b))} stroke={b.color} strokeWidth={2} fill="none" transform={`translate(${(i - 1) * 3},0)`} />
        ))}
        <circle cx={cx} cy={cy} r={180} fill="url(#fog)" />
        <circle cx={cx} cy={cy} r={8} fill="#56D9F5" />
        <text x={cx + 12} y={cy - 10} fill="#56D9F5" fontSize={13} fontFamily="JetBrains Mono">
          {CAMERA.id}
        </text>
        {Object.values(STOPS).map((st) => {
          const [x, y] = proj(st.pos);
          return (
            <g key={st.id}>
              <circle cx={x} cy={y} r={5} fill="#F1F5F9" />
              <text x={x + 9} y={y + 4} fill="#94A3B8" fontSize={12}>
                {st.name}
              </text>
            </g>
          );
        })}
        {(() => {
          const [x, y] = proj(SCHOOL.pos);
          return (
            <g>
              <rect x={x - 7} y={y - 7} width={14} height={14} fill="#56D9F5" />
              <text x={x + 12} y={y + 4} fill="#F1F5F9" fontSize={12}>
                {SCHOOL.name}
              </text>
            </g>
          );
        })()}
      </svg>
      <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-md border border-line-strong bg-ink-850 px-3 py-1.5 text-[11.5px] text-fg-2">
        Schematic map · {reason}
      </div>
    </div>
  );
}
