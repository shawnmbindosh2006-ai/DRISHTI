import type { Status } from "../api/types";
import type { TravelMode } from "./RoadScene";

export type Lang = "en" | "hi";

export const MODE_META: Record<TravelMode, { en: string; hi: string; kmh: number; start: number }> = {
  bus: { en: "School bus", hi: "स्कूल बस", kmh: 30, start: 900 },
  car: { en: "Car", hi: "कार", kmh: 40, start: 1200 },
  cycle: { en: "Cycle", hi: "साइकिल", kmh: 15, start: 600 },
  walk: { en: "Walk", hi: "पैदल", kmh: 5, start: 300 },
};

/** Plain words for the backend's status codes. Never "safe". */
export const PLAIN: Record<Status, { en: string; hi: string }> = {
  GREEN: { en: "Clear", hi: "साफ़" },
  AMBER: { en: "Reduced", hi: "कम" },
  RED: { en: "Poor", hi: "बहुत कम" },
  UNKNOWN: { en: "No reading", hi: "जानकारी नहीं" },
};

const ROAD = { en: "Canal Road", hi: "कैनाल रोड" };

export function headline(status: Status, inside: boolean, lang: Lang) {
  const t = {
    RED: inside ? { en: "You're in thick fog", hi: "आप घने कोहरे में हैं" } : { en: "Thick fog ahead", hi: "आगे घना कोहरा" },
    AMBER: inside ? { en: "You're in fog", hi: "आप कोहरे में हैं" } : { en: "Fog building ahead", hi: "आगे कोहरा बढ़ रहा है" },
    GREEN: { en: "Camera ahead sees clearly", hi: "आगे कैमरे में साफ़ दिख रहा है" },
    UNKNOWN: { en: "Camera ahead can't see", hi: "आगे का कैमरा देख नहीं पा रहा" },
  }[status];
  return t[lang];
}

export function subline(dist: number, lang: Lang) {
  if (dist <= 0) return lang === "en" ? `${ROAD.en} · camera stretch` : `${ROAD.hi} · कैमरा वाला हिस्सा`;
  const d = roundDist(dist);
  return lang === "en" ? `${ROAD.en} · ${d} ahead` : `${ROAD.hi} · ${d} आगे`;
}

export function roundDist(m: number) {
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.max(0, Math.round(m / 50) * 50)} m`;
}

const TIPS: Record<TravelMode, Record<"fog" | "unknown" | "clear", { en: string[]; hi: string[] }>> = {
  car: {
    fog: { en: ["Slow down", "Low beams and fog lamps on", "Keep a long gap"], hi: ["धीरे चलें", "लो बीम और फ़ॉग लैंप चालू करें", "आगे की गाड़ी से दूरी रखें"] },
    unknown: { en: ["No camera reading", "Drive as if it's foggy"], hi: ["कैमरे से जानकारी नहीं", "कोहरा मानकर सावधानी से चलें"] },
    clear: { en: ["Winter mornings change fast", "Stay alert"], hi: ["सर्दियों की सुबह मौसम जल्दी बदलता है", "सतर्क रहें"] },
  },
  bus: {
    fog: { en: ["Slow down, hazards on at stops", "Wait for the dispatcher's call", "Count children on and off"], hi: ["धीरे चलें, स्टॉप पर हैज़र्ड लाइट जलाएँ", "डिस्पैचर के निर्देश का इंतज़ार करें", "बच्चों की गिनती करें"] },
    unknown: { en: ["No camera reading", "Dispatcher is checking the camera"], hi: ["कैमरे से जानकारी नहीं", "डिस्पैचर कैमरा जाँच रहे हैं"] },
    clear: { en: ["Follow the normal timetable"], hi: ["सामान्य समय-सारणी से चलें"] },
  },
  cycle: {
    fog: { en: ["Front and rear lights on", "Ride slowly, keep left", "Wear something bright"], hi: ["आगे-पीछे की लाइट जलाएँ", "धीरे चलाएँ, बाईं ओर रहें", "चमकीले कपड़े पहनें"] },
    unknown: { en: ["No camera reading", "Ride as if it's foggy"], hi: ["कैमरे से जानकारी नहीं", "कोहरा मानकर सावधानी से चलाएँ"] },
    clear: { en: ["Lights on anyway at dawn"], hi: ["सुबह-सुबह लाइट जलाकर रखें"] },
  },
  walk: {
    fog: { en: ["Wear something bright", "Cross only at crossings", "Walk facing traffic"], hi: ["चमकीले कपड़े पहनें", "सिर्फ़ ज़ेब्रा क्रॉसिंग पर सड़क पार करें", "सामने से आती गाड़ियों की ओर चलें"] },
    unknown: { en: ["No camera reading", "Take extra care crossing"], hi: ["कैमरे से जानकारी नहीं", "सड़क पार करते समय ज़्यादा सावधानी रखें"] },
    clear: { en: ["Stay on the footpath"], hi: ["फ़ुटपाथ पर चलें"] },
  },
};

export function tips(mode: TravelMode, status: Status, lang: Lang) {
  const k = status === "UNKNOWN" ? "unknown" : status === "GREEN" ? "clear" : "fog";
  return TIPS[mode][k][lang];
}

export function voiceLine(status: Status, dist: number, mode: TravelMode, lang: Lang) {
  const inside = dist <= 0;
  const d = roundDist(dist);
  const first = tips(mode, status, lang)[0];
  if (lang === "hi") {
    if (status === "UNKNOWN") return `आगे कैनाल रोड का कैमरा देख नहीं पा रहा। ${first}।`;
    if (status === "GREEN") return `कैनाल रोड के कैमरे में साफ़ दिख रहा है।`;
    const what = status === "RED" ? "घना कोहरा" : "कोहरा";
    return inside ? `आप ${what} वाले हिस्से में हैं। ${first}।` : `${d} आगे कैनाल रोड पर ${what} है। ${first}।`;
  }
  if (status === "UNKNOWN") return `The camera on Canal Road can't see right now. ${first}.`;
  if (status === "GREEN") return `The Canal Road camera sees clearly.`;
  const what = status === "RED" ? "Thick fog" : "Fog";
  return inside ? `${what} around you on Canal Road. ${first}.` : `${what} on Canal Road in ${d}. ${first}.`;
}
