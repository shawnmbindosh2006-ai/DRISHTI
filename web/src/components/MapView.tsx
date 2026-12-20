import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReviewResponse, Status } from "../api/types";
import {
  BOUNDS,
  BUSES,
  CAMERA,
  CAMERAS,
  JUNCTION,
  SCHOOL,
  SEGMENTS,
  STOPS,
  along,
  busPath,
  busState,
  type LngLat,
} from "../data/network";
import { approvedDelay, useStore } from "../state/store";
import { useCorridor } from "../api/hooks";
import { CORRIDOR_AGREE, CORRIDOR_CAMERAS } from "./CorridorPanel";
import { SEGMENT_STATE } from "../lib/corridor";
import { CONTRACT_ROUTES } from "../data/network";
import { MapFallback } from "./MapFallback";
import { Crosshair, Layers, Maximize2 } from "lucide-react";

maplibregl.setWorkerUrl(workerUrl);

const OFM = "https://tiles.openfreemap.org";

/** Check that the vector basemap is reachable; otherwise draw on a local, tile-free style. */
async function probeTiles(): Promise<boolean> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 3500);
  try {
    const r = await fetch(`${OFM}/planet`, { signal: ctl.signal });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

/** Tile-free fallback: background plus a 0.005° survey grid so scale and orientation stay readable. */
function localStyle(): StyleSpecification {
  const lines: GeoJSON.Feature[] = [];
  for (let x = 76.95; x <= 77.1; x += 0.005)
    lines.push({ type: "Feature", properties: { major: Math.round(x * 1000) % 25 === 0 }, geometry: { type: "LineString", coordinates: [[x, 28.92], [x, 29.06]] } });
  for (let y = 28.92; y <= 29.06; y += 0.005)
    lines.push({ type: "Feature", properties: { major: Math.round(y * 1000) % 25 === 0 }, geometry: { type: "LineString", coordinates: [[76.95, y], [77.1, y]] } });
  return {
    version: 8,
    sources: { grid: { type: "geojson", data: { type: "FeatureCollection", features: lines } } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#0A121E" } },
      { id: "grid", type: "line", source: "grid", paint: { "line-color": ["case", ["get", "major"], "#17283C", "#101D2C"], "line-width": 1 } },
    ],
  };
}
const STATUS_HEX: Record<Status, string> = { GREEN: "#50E3B2", AMBER: "#FFB84D", RED: "#FF5768", UNKNOWN: "#A7B4C6" };

/** Original dark basemap built on OpenFreeMap's OpenMapTiles vector schema. */
function baseStyle(): StyleSpecification {
  const road = (id: string, classes: string[], color: string, w: [number, number, number, number], minzoom = 9) => ({
    id,
    type: "line" as const,
    source: "omt",
    "source-layer": "transportation",
    minzoom,
    filter: ["match", ["get", "class"], classes, true, false] as unknown as maplibregl.FilterSpecification,
    layout: { "line-cap": "round" as const, "line-join": "round" as const },
    paint: { "line-color": color, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], w[0], w[1], w[2], w[3]] as unknown as number },
  });
  return {
    version: 8,
    glyphs: `${OFM}/fonts/{fontstack}/{range}.pbf`,
    sources: { omt: { type: "vector", url: `${OFM}/planet`, attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#0A121E" } },
      { id: "landuse", type: "fill", source: "omt", "source-layer": "landuse", paint: { "fill-color": "#0C1623", "fill-opacity": 0.9 } },
      { id: "landcover", type: "fill", source: "omt", "source-layer": "landcover", paint: { "fill-color": "#0B1A1C", "fill-opacity": 0.55 } },
      { id: "park", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": "#0C1B1D", "fill-opacity": 0.7 } },
      { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": "#0A1E2E" } },
      { id: "waterway", type: "line", source: "omt", "source-layer": "waterway", paint: { "line-color": "#123049", "line-width": 1.4 } },
      { id: "building", type: "fill", source: "omt", "source-layer": "building", minzoom: 13, paint: { "fill-color": "#101B29", "fill-outline-color": "#16243A" } },
      road("road-minor", ["minor", "service", "track"], "#142233", [12, 0.6, 18, 10], 12),
      road("road-major", ["primary", "secondary", "tertiary"], "#1B2E46", [9, 0.8, 18, 18]),
      road("road-trunk", ["trunk", "motorway"], "#24405E", [6, 1, 18, 24], 6),
      {
        id: "rail",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        filter: ["==", ["get", "class"], "rail"],
        paint: { "line-color": "#1E3047", "line-width": 1.2, "line-dasharray": [3, 3] },
      },
      {
        id: "place",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        filter: ["match", ["get", "class"], ["city", "town", "suburb", "village", "neighbourhood"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 10.5,
          "text-transform": "uppercase",
          "text-letter-spacing": 0.12,
        },
        paint: { "text-color": "#4A6078", "text-halo-color": "#0A121E", "text-halo-width": 1.2 },
      },
    ],
  };
}

function circle(center: LngLat, radiusM: number, n = 48): LngLat[] {
  const out: LngLat[] = [];
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.cos((center[1] * Math.PI) / 180));
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push([center[0] + Math.cos(a) * dLng, center[1] + Math.sin(a) * dLat]);
  }
  return out;
}

function cone(pos: LngLat, bearing: number, range = 420, spread = 26): LngLat[] {
  const pts: LngLat[] = [pos];
  for (let a = -spread; a <= spread; a += 4) {
    const b = ((bearing + a) * Math.PI) / 180;
    pts.push([pos[0] + (Math.sin(b) * range) / (111320 * Math.cos((pos[1] * Math.PI) / 180)), pos[1] + (Math.cos(b) * range) / 111320]);
  }
  pts.push(pos);
  return pts;
}

/** Visual fog field: points along S1 and around the camera, weighted by the simulation density input. */
function fogPoints(density: number) {
  const feats: GeoJSON.Feature[] = [];
  const s1 = SEGMENTS.S1.coords;
  for (let i = 0; i <= 40; i++) {
    const { p } = along(s1, i / 40);
    const w = 0.55 + 0.45 * Math.exp(-(((i / 40 - 0.32) / 0.35) ** 2));
    feats.push({ type: "Feature", properties: { w: w * density }, geometry: { type: "Point", coordinates: p } });
  }
  // Regional low-lying fog, weaker away from the canal corridor.
  for (const s of ["S2", "S3", "S4"]) {
    const c = SEGMENTS[s].coords;
    for (let i = 0; i <= 18; i++) {
      const { p } = along(c, i / 18);
      feats.push({ type: "Feature", properties: { w: density * (s === "S4" ? 0.28 : 0.42) }, geometry: { type: "Point", coordinates: p } });
    }
  }
  return { type: "FeatureCollection" as const, features: feats };
}

function supportsWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function MapView({ review }: { review: ReviewResponse | undefined }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const busMarkers = useRef<Record<string, maplibregl.Marker>>({});
  const [ready, setReady] = useState(false);
  const [tilesDown, setTilesDown] = useState(false);
  const [webgl] = useState(supportsWebGL);
  const [pitched, setPitched] = useState(true);
  const density = useStore((s) => s.density);
  const scenario = useStore((s) => s.scenario);
  const focusBus = useStore((s) => s.focusBus);
  const cameraSelected = useStore((s) => s.cameraSelected);
  const latched = useStore((s) => s.latched);
  const budget = useStore((s) => s.budget);
  const agree = useStore((s) => s.corridorAgree);
  const focusSegment = useStore((s) => s.focusSegment);
  const corridor = useCorridor({ budget, routes: CONTRACT_ROUTES, cameras: agree ? CORRIDOR_AGREE : CORRIDOR_CAMERAS }).data;

  const status: Status = review?.status ?? "GREEN";
  const affected = review?.affected ?? [];
  const fogDensity = scenario === "fog" || scenario === "partial" || scenario === "glare" ? density : 0;

  // ---- init
  useEffect(() => {
    if (!webgl || !el.current) return;
    let cancelled = false;
    let map: maplibregl.Map | null = null;
    probeTiles().then((ok) => {
      if (cancelled || !el.current) return;
      if (!ok) setTilesDown(true);
      map = init(el.current, ok);
    });
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, [webgl]);

  function init(container: HTMLDivElement, tiles: boolean) {
    const map = new maplibregl.Map({
      container,
      style: tiles ? baseStyle() : localStyle(),
      bounds: BOUNDS as maplibregl.LngLatBoundsLike,
      fitBoundsOptions: { padding: { top: 80, bottom: 170, left: 60, right: 110 } },
      pitch: 38,
      bearing: -12,
      attributionControl: { compact: true },
      maxZoom: 18,
      minZoom: 10,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    let tileErrors = 0;
    map.on("error", (e: unknown) => {
      const src = (e as unknown as { sourceId?: string }).sourceId;
      if (src === "omt" || /openfreemap/.test(String((e as { error?: Error }).error?.message ?? ""))) {
        tileErrors++;
        if (tileErrors > 2) setTilesDown(true);
      }
    });
    map.on("load", () => {
      try {
        (map as unknown as { setSky?: (s: object) => void }).setSky?.({
          "sky-color": "#0A121E",
          "horizon-color": "#1A2D43",
          "fog-color": "#0D1724",
          "fog-ground-blend": 0.4,
          "horizon-fog-blend": 0.6,
          "sky-horizon-blend": 0.6,
          "atmosphere-blend": 0.4,
        });
      } catch {
        /* optional */
      }
      const segFC: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: Object.values(SEGMENTS).map((s) => ({
          type: "Feature",
          id: ["S1", "S2", "S3", "S4"].indexOf(s.id),
          properties: { id: s.id },
          geometry: { type: "LineString", coordinates: s.coords },
        })),
      };
      map.addSource("segments", { type: "geojson", data: segFC });
      map.addSource("routes", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: BUSES.map((b, i) => ({
            type: "Feature",
            properties: { id: b.id, color: b.color, offset: [-3.5, 3.5, 0][i] },
            geometry: { type: "LineString", coordinates: busPath(b) },
          })),
        },
      });
      map.addSource("fog", { type: "geojson", data: fogPoints(0) });
      map.addSource("cone", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: CAMERAS.map((c) => ({
            type: "Feature",
            properties: { id: c.id, primary: c.id === CAMERA.id },
            geometry: { type: "Polygon", coordinates: [cone(c.pos, c.bearing)] },
          })),
        },
      });
      map.addSource("school", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circle(SCHOOL.pos, 90)] } },
      });

      map.addLayer({ id: "school-zone", type: "fill", source: "school", paint: { "fill-color": "#56D9F5", "fill-opacity": 0.08 } });
      map.addLayer({ id: "school-zone-line", type: "line", source: "school", paint: { "line-color": "#56D9F5", "line-opacity": 0.4, "line-width": 1, "line-dasharray": [2, 2] } });
      map.addLayer({
        id: "seg-casing",
        type: "line",
        source: "segments",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#050A12", "line-width": ["interpolate", ["linear"], ["zoom"], 11, 7, 16, 18] },
      });
      map.addLayer({
        id: "seg-base",
        type: "line",
        source: "segments",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#2A405A", "line-width": ["interpolate", ["linear"], ["zoom"], 11, 4, 16, 12] },
      });
      map.addLayer({
        id: "seg-corridor",
        type: "line",
        source: "segments",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["coalesce", ["feature-state", "color"], "#2A405A"],
          "line-opacity": ["coalesce", ["feature-state", "opacity"], 0],
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 8, 16, 22],
          "line-blur": 0.4,
        },
      });
      map.addLayer({
        id: "seg-corridor-dash",
        type: "line",
        source: "segments",
        layout: { "line-cap": "butt", "line-join": "round" },
        paint: {
          "line-color": "#070D16",
          "line-opacity": ["coalesce", ["feature-state", "dash"], 0],
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 8, 16, 22],
          "line-dasharray": [1.1, 1.1],
        },
      });
      map.addLayer({
        id: "seg-alert-glow",
        type: "line",
        source: "segments",
        filter: ["==", ["get", "id"], "S1"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#FF5768", "line-opacity": 0, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 16, 16, 38], "line-blur": 10 },
      });
      map.addLayer({
        id: "seg-alert",
        type: "line",
        source: "segments",
        filter: ["==", ["get", "id"], "S1"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#FF5768", "line-opacity": 0, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 5, 16, 14] },
      });
      map.addLayer({
        id: "routes",
        type: "line",
        source: "routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.6, 16, 3.5],
          "line-offset": ["interpolate", ["linear"], ["zoom"], 11, ["*", ["get", "offset"], 0.6], 16, ["*", ["get", "offset"], 1.6]],
          "line-opacity": 0.9,
        },
      });
      map.addLayer({
        id: "fog-heat",
        type: "heatmap",
        source: "fog",
        paint: {
          "heatmap-weight": ["get", "w"],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 11, 1.3, 16, 2.2],
          "heatmap-radius": ["interpolate", ["exponential", 2], ["zoom"], 11, 40, 14, 150, 17, 520],
          "heatmap-opacity": 0.85,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(200,214,229,0)",
            0.15,
            "rgba(170,190,210,0.14)",
            0.45,
            "rgba(196,210,226,0.32)",
            0.75,
            "rgba(220,230,240,0.48)",
            1,
            "rgba(236,242,248,0.62)",
          ],
        },
      });
      map.addLayer({ id: "cone", type: "fill", source: "cone", paint: { "fill-color": "#56D9F5", "fill-opacity": 0.12 } });
      map.addLayer({ id: "cone-line", type: "line", source: "cone", paint: { "line-color": "#56D9F5", "line-opacity": 0.45, "line-width": 1 } });

      map.on("mouseenter", "seg-base", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "seg-base", () => (map.getCanvas().style.cursor = ""));
      map.on("click", "seg-base", (e: maplibregl.MapLayerMouseEvent) => {
        const id = e.features?.[0]?.properties?.id;
        if (id === "S1") {
          const s = useStore.getState();
          if (s.lastReview?.action === "REQUEST_REVIEW") s.setDrawer(true);
          else {
            s.selectCamera(true);
            s.setTab("camera");
          }
        }
      });
      setReady(true);
    });
    return map;
  }

  // ---- static HTML markers (stops, school, camera, segment labels)
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const ms: maplibregl.Marker[] = [];
    const add = (node: HTMLElement, pos: LngLat, anchor: maplibregl.PositionAnchor = "center") =>
      ms.push(new maplibregl.Marker({ element: node, anchor }).setLngLat(pos).addTo(map));

    for (const s of Object.values(STOPS)) {
      const n = document.createElement("div");
      n.className = "margdrishti-stop";
      n.dataset.stop = s.id;
      n.innerHTML = `<span class="dot"></span><span class="lbl">${s.name}<small>${s.id} · pickup</small></span>`;
      add(n, s.pos, "left");
    }
    const school = document.createElement("div");
    school.className = "margdrishti-school";
    school.innerHTML = `<span class="ic">▲</span><span class="lbl">${SCHOOL.name}<small>School · fictitious</small></span>`;
    add(school, SCHOOL.pos, "left");

    for (const c of CAMERAS) {
      const cam = document.createElement("button");
      cam.className = "margdrishti-cam";
      cam.dataset.cam = c.id;
      if (c.id !== CAMERA.id) cam.dataset.secondary = "1";
      cam.setAttribute("aria-label", `Camera ${c.id}, ${c.label}`);
      cam.innerHTML = `<span class="ring pulse-ring"></span><span class="core"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg></span><span class="tag">${c.id}</span>`;
      cam.onclick = () => {
        const s = useStore.getState();
        if (c.id === CAMERA.id) {
          s.selectCamera(true);
          s.setTab("camera");
        } else {
          s.setTab("corridor");
          s.setFocusSegment(c.segment);
        }
        map.easeTo({ center: c.pos, zoom: 15.2, pitch: 52, bearing: c.bearing - 90, duration: 1400 });
      };
      add(cam, c.pos);
    }

    for (const s of Object.values(SEGMENTS)) {
      const n = document.createElement("div");
      n.className = "margdrishti-seg";
      n.dataset.seg = s.id;
      n.textContent = s.id;
      add(n, along(s.coords, s.id === "S1" ? 0.62 : 0.5).p);
    }
    const j = document.createElement("div");
    j.className = "margdrishti-junction";
    j.title = JUNCTION.name;
    add(j, JUNCTION.pos);

    for (const b of BUSES) {
      const n = document.createElement("button");
      n.className = "margdrishti-bus";
      n.dataset.bus = b.id;
      n.style.setProperty("--bus", b.color);
      n.setAttribute("aria-label", `Focus ${b.id}`);
      n.innerHTML = `<span class="arrow"></span><span class="id">${b.id.replace("BUS-", "")}</span>`;
      n.onclick = () => useStore.getState().setFocusBus(useStore.getState().focusBus === b.id ? null : b.id);
      busMarkers.current[b.id] = new maplibregl.Marker({ element: n, rotationAlignment: "map" }).setLngLat(busPath(b)[0]).addTo(map);
    }
    return () => {
      ms.forEach((m) => m.remove());
      Object.values(busMarkers.current).forEach((m) => m.remove());
      busMarkers.current = {};
    };
  }, [ready]);

  // ---- bus animation (simulated clock)
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const loop = () => {
      const s = useStore.getState();
      for (const b of BUSES) {
        const st = busState(b, s.simMinutes, approvedDelay(s.approval, b.id));
        const m = busMarkers.current[b.id];
        if (m) {
          m.setLngLat(st.pos);
          const el = m.getElement();
          el.style.setProperty("--rot", `${st.bearing}deg`);
          el.dataset.phase = st.phase;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  // ---- decision-driven styling
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("fog") as GeoJSONSource).setData(fogPoints(fogDensity));
    const alert = review && review.action === "REQUEST_REVIEW";
    const unknown = review?.status === "UNKNOWN";
    const color = STATUS_HEX[status];
    map.setPaintProperty("seg-alert", "line-color", color);
    map.setPaintProperty("seg-alert-glow", "line-color", color);
    map.setPaintProperty("seg-alert", "line-opacity", alert || unknown ? 1 : 0);
    map.setPaintProperty("seg-alert", "line-dasharray", unknown ? [1.2, 1.2] : [1, 0]);
    const held = unknown && latched;
    if (held) map.setPaintProperty("seg-alert-glow", "line-color", STATUS_HEX[latched.status]);
    map.setPaintProperty("seg-alert-glow", "line-opacity", alert ? (status === "RED" ? 0.55 : 0.35) : held ? 0.3 : 0);
    map.setPaintProperty("routes", "line-opacity", [
      "case",
      ["==", ["get", "id"], focusBus ?? "__none"],
      1,
      focusBus ? 0.25 : 0.9,
    ]);
    map.setPaintProperty("cone", "fill-opacity", cameraSelected ? 0.16 : 0.07);
    document.querySelectorAll<HTMLElement>(".margdrishti-bus").forEach((n) => {
      n.dataset.affected = affected.includes(n.dataset.bus!) ? (status === "RED" ? "red" : "amber") : "";
      n.dataset.dim = focusBus && focusBus !== n.dataset.bus ? "1" : "";
    });
    document.querySelectorAll<HTMLElement>(".margdrishti-seg").forEach((n) => {
      n.dataset.state = n.dataset.seg === "S1" ? (unknown ? "unknown" : alert ? status.toLowerCase() : "") : "";
    });
    const exposedStops = new Set(BUSES.filter((b) => affected.includes(b.id)).flatMap((b) => b.stops));
    document.querySelectorAll<HTMLElement>(".margdrishti-stop").forEach((n) => {
      n.dataset.exposed = exposedStops.has(n.dataset.stop!) ? "1" : "";
    });
    document.querySelectorAll<HTMLElement>(".margdrishti-cam").forEach((n) => {
      const id = n.dataset.cam!;
      if (id === CAMERA.id) {
        n.dataset.status = status.toLowerCase();
        return;
      }
      const seg = CAMERAS.find((c) => c.id === id)?.segment;
      const rep = seg ? corridor?.segments[seg]?.reports.find((r) => r.camera === id) : undefined;
      n.dataset.status = (rep?.status ?? "green").toLowerCase();
    });
  }, [ready, review, status, affected, fogDensity, focusBus, cameraSelected, latched]);

  // ---- corridor states colour every watched road
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !corridor) return;
    const ids = ["S1", "S2", "S3", "S4"];
    const inspect = new Set(corridor.plan.inspect);
    ids.forEach((id, i) => {
      const seg = corridor.segments[id];
      const m = seg ? SEGMENT_STATE[seg.state] : undefined;
      const flagged = !!seg && seg.state !== "MONITOR";
      map.setFeatureState(
        { source: "segments", id: i },
        {
          color: m ? getComputedStyle(document.documentElement).getPropertyValue(m.color.slice(4, -1)).trim() || "#94A3B8" : "#2A405A",
          opacity: flagged ? (inspect.has(id) ? 0.95 : 0.6) : 0,
          dash: m?.hatch ? 0.85 : 0,
        },
      );
    });
    document.querySelectorAll<HTMLElement>(".margdrishti-seg").forEach((n) => {
      const seg = corridor.segments[n.dataset.seg!];
      n.dataset.corridor = seg && seg.state !== "MONITOR" ? SEGMENT_STATE[seg.state].short : "";
      n.dataset.inspect = inspect.has(n.dataset.seg!) ? "1" : "";
      n.dataset.focus = focusSegment === n.dataset.seg ? "1" : "";
    });
  }, [ready, corridor, focusSegment]);

  // ---- focus bus => fit its path
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focusBus) return;
    const b = BUSES.find((x) => x.id === focusBus);
    if (!b) return;
    const p = busPath(b);
    const bb = p.reduce((acc, c) => acc.extend(c as [number, number]), new maplibregl.LngLatBounds(p[0], p[0]));
    map.fitBounds(bb, { padding: { top: 90, bottom: 170, left: 60, right: 60 }, duration: 1100, pitch: 30 });
  }, [ready, focusBus]);

  const api = useMemo(
    () => ({
      overview() {
        mapRef.current?.fitBounds(BOUNDS as maplibregl.LngLatBoundsLike, {
          padding: { top: 80, bottom: 170, left: 60, right: 110 },
          pitch: pitched ? 38 : 0,
          bearing: -12,
          duration: 1200,
        });
      },
      focusS1() {
        const c = SEGMENTS.S1.coords;
        const bb = c.reduce((acc, x) => acc.extend(x as [number, number]), new maplibregl.LngLatBounds(c[0], c[0]));
        mapRef.current?.fitBounds(bb, { padding: { top: 120, bottom: 200, left: 80, right: 80 }, pitch: 50, bearing: -30, duration: 1400 });
      },
    }),
    [pitched],
  );
  // exposed for demo controller
  useEffect(() => {
    (window as unknown as { __margdrishtiMap?: typeof api }).__margdrishtiMap = api;
  }, [api]);

  if (!webgl) return <MapFallback review={review} reason="WebGL unavailable" />;

  return (
    <div className="absolute inset-0">
      <div ref={el} style={{ position: "absolute", inset: 0 }} role="application" aria-label="Transport map of the simulated Sonipat school network" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-ink-900">
          <div className="flex items-center gap-3 text-sm text-fg-3">
            <span className="size-2 animate-pulse rounded-full bg-ice" /> Loading map…
          </div>
        </div>
      )}
      {tilesDown && (
        <div className="pointer-events-none absolute top-12 left-3 hidden sm:block z-10 rounded-md border border-line bg-ink-900/90 px-2.5 py-1 font-mono text-[10px] text-fg-3">
          BASEMAP OFFLINE · LOCAL GRID · ROUTES FROM BUNDLED OSM GEOMETRY
        </div>
      )}
      <div className="absolute top-[118px] right-[10px] z-10 flex flex-col overflow-hidden rounded-[4px] border border-line bg-ink-800">
        <button className="grid size-[29px] place-items-center text-fg-2 hover:text-fg" title="Fit network" aria-label="Fit whole network" onClick={api.overview}>
          <Maximize2 size={14} />
        </button>
        <button className="grid size-[29px] place-items-center border-t border-line text-fg-2 hover:text-fg" title="Focus segment S1" aria-label="Focus segment S1" onClick={api.focusS1}>
          <Crosshair size={14} />
        </button>
        <button
          className="grid size-[29px] place-items-center border-t border-line text-fg-2 hover:text-fg"
          title={pitched ? "Flat view" : "Perspective view"}
          aria-label="Toggle perspective"
          onClick={() => {
            setPitched(!pitched);
            mapRef.current?.easeTo({ pitch: pitched ? 0 : 45, duration: 700 });
          }}
        >
          <Layers size={14} />
        </button>
      </div>
    </div>
  );
}
