/**
 * Simulated school transport network.
 *
 * Roads follow real streets in Sonipat, Haryana (NH-44 fog belt). The school,
 * pickup stops, buses, timetable and children are fictitious. Route/segment
 * membership is taken verbatim from contract.json: BUS-7 and BUS-9 use S1,
 * BUS-2 uses S4 only.
 */
import type { RouteSpec } from "../api/types";
import { ENCODED } from "./encoded";

export type LngLat = [number, number];

export function decodePolyline(s: string): LngLat[] {
  let i = 0;
  let lat = 0;
  let lng = 0;
  const out: LngLat[] = [];
  while (i < s.length) {
    for (let k = 0; k < 2; k++) {
      let r = 0;
      let sh = 0;
      let b: number;
      do {
        b = s.charCodeAt(i++) - 63;
        r |= (b & 31) << sh;
        sh += 5;
      } while (b >= 32);
      const d = r & 1 ? ~(r >> 1) : r >> 1;
      if (k === 0) lat += d;
      else lng += d;
    }
    out.push([lng / 1e5, lat / 1e5]);
  }
  return out;
}

export interface Segment {
  id: string;
  label: string;
  coords: LngLat[];
  lengthM: number;
}

const R = 6371000;
export function haversine(a: LngLat, b: LngLat) {
  const toRad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toRad;
  const dLng = (b[0] - a[0]) * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const pathLength = (c: LngLat[]) => c.slice(1).reduce((s, p, i) => s + haversine(c[i], p), 0);

/** Point at fraction t (0..1) along a polyline, plus heading in degrees. */
export function along(c: LngLat[], t: number): { p: LngLat; bearing: number } {
  const total = pathLength(c);
  let target = Math.max(0, Math.min(1, t)) * total;
  for (let i = 1; i < c.length; i++) {
    const d = haversine(c[i - 1], c[i]);
    if (target <= d || i === c.length - 1) {
      const f = d === 0 ? 0 : Math.min(1, target / d);
      const p: LngLat = [c[i - 1][0] + (c[i][0] - c[i - 1][0]) * f, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * f];
      const bearing = (Math.atan2(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]) * 180) / Math.PI;
      return { p, bearing };
    }
    target -= d;
  }
  return { p: c[c.length - 1], bearing: 0 };
}

const seg = (id: string, label: string): Segment => {
  const coords = decodePolyline(ENCODED[id]);
  return { id, label, coords, lengthM: pathLength(coords) };
};

export const SEGMENTS: Record<string, Segment> = {
  S1: seg("S1", "Canal approach to school"),
  S2: seg("S2", "Lake–Market collector"),
  S3: seg("S3", "Grove link road"),
  S4: seg("S4", "Hill bypass"),
};

export const SCHOOL = { name: "Himkund Public School", note: "fictitious", pos: SEGMENTS.S1.coords.at(-1)! };
export const JUNCTION = { name: "Canal junction", pos: SEGMENTS.S1.coords[0] };

/**
 * The watched corridor: five simulated roadside cameras over the four segments.
 * Camera ids and segment mapping match corridor.json exactly. S1 carries two
 * cameras, which is what lets the backend report CONFLICT when they disagree.
 */
export interface CameraSpec {
  id: string;
  segment: string;
  label: string;
  at: number; // fraction along the segment
  pos: LngLat;
  bearing: number;
}
const cam = (id: string, segment: string, label: string, at: number): CameraSpec => {
  const a = along(SEGMENTS[segment].coords, at);
  return { id, segment, label, at, pos: a.p, bearing: a.bearing };
};
export const CAMERAS: CameraSpec[] = [
  cam("CAM-01", "S1", "Canal approach, eastbound", 0.32),
  cam("CAM-02", "S1", "Canal approach, school end", 0.78),
  cam("CAM-03", "S2", "Lake–Market collector", 0.55),
  cam("CAM-04", "S3", "Grove link road", 0.18),
  cam("CAM-05", "S4", "Hill bypass", 0.45),
];
export const cameraById = (id: string) => CAMERAS.find((c) => c.id === id);
/** The camera the single-camera review screens use. */
export const CAMERA = CAMERAS[0];

export interface Stop {
  id: string; // must match contract stop names
  name: string;
  pos: LngLat;
}
export const STOPS: Record<string, Stop> = {
  Lake: { id: "Lake", name: "Lake Colony", pos: SEGMENTS.S2.coords[0] },
  Market: { id: "Market", name: "Old Market Chowk", pos: [77.01202, 29.0019] },
  Grove: { id: "Grove", name: "Mango Grove", pos: SEGMENTS.S3.coords[0] },
  Hill: { id: "Hill", name: "Hill View Enclave", pos: SEGMENTS.S4.coords[0] },
};

export interface Bus {
  id: string;
  color: string;
  segments: string[]; // contract order
  path: string[]; // travel order
  stops: string[];
  /** Simulated timetable, minutes after midnight IST. */
  times: Record<string, number>;
  arrive: number;
  driver: string;
  seats: number;
}

const hm = (h: number, m: number) => h * 60 + m;
export const BUSES: Bus[] = [
  {
    id: "BUS-7",
    color: "#56D9F5",
    segments: ["S1", "S2"],
    path: ["S2", "S1"],
    stops: ["Lake", "Market"],
    times: { Lake: hm(6, 40), Market: hm(6, 48) },
    arrive: hm(7, 0),
    driver: "Driver A (simulated)",
    seats: 40,
  },
  {
    id: "BUS-9",
    color: "#B69CFF",
    segments: ["S1", "S3"],
    path: ["S3", "S1"],
    stops: ["Grove"],
    times: { Grove: hm(6, 45) },
    arrive: hm(6, 59),
    driver: "Driver B (simulated)",
    seats: 32,
  },
  {
    id: "BUS-2",
    color: "#50E3B2",
    segments: ["S4"],
    path: ["S4"],
    stops: ["Hill"],
    times: { Hill: hm(6, 46) },
    arrive: hm(6, 58),
    driver: "Driver C (simulated)",
    seats: 32,
  },
];

/** Exactly the contract's request routes. */
export const CONTRACT_ROUTES: RouteSpec[] = BUSES.map((b) => ({ id: b.id, segments: b.segments, stops: b.stops }));

export const busPath = (b: Bus): LngLat[] => b.path.flatMap((s, i) => (i ? SEGMENTS[s].coords.slice(1) : SEGMENTS[s].coords));

/**
 * Position of a bus at simulated time `now`, honouring an approved delay preview.
 * Before its first stop the bus waits there; after arrival it is at school.
 */
export function busState(b: Bus, now: number, delay = 0) {
  const start = b.times[b.stops[0]] + delay;
  const end = b.arrive + delay;
  const path = busPath(b);
  const t = (now - start) / (end - start);
  const phase = t < 0 ? "waiting" : t >= 1 ? "arrived" : "enroute";
  const { p, bearing } = along(path, Math.max(0, Math.min(1, t)));
  return { pos: p, bearing, progress: Math.max(0, Math.min(1, t)), phase };
}

export const fmtTime = (mins: number) => {
  const m = Math.round(mins) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** Fictitious children for the parent preview. No real identities. */
export const CHILDREN = [
  { id: "c1", name: "Aarav (sample)", bus: "BUS-7", stop: "Market", guardian: "Parent of Aarav" },
  { id: "c2", name: "Meher (sample)", bus: "BUS-9", stop: "Grove", guardian: "Parent of Meher" },
  { id: "c3", name: "Kabir (sample)", bus: "BUS-2", stop: "Hill", guardian: "Parent of Kabir" },
];

export const BOUNDS: [LngLat, LngLat] = (() => {
  const all = Object.values(SEGMENTS).flatMap((s) => s.coords);
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
})();
