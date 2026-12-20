import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertOctagon,
  AlertTriangle,
  Bike,
  BusFront,
  Car,
  CheckCircle2,
  ChevronRight,
  CloudFog,
  Footprints,
  HelpCircle,
  Info,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReviewResponse, Status } from "../api/types";
import { CompareSlider, RetentionBars } from "../components/CameraPanel";
import { BUSES, STOPS, fmtTime } from "../data/network";
import { approvedDelay, PRESETS, useStore } from "../state/store";
import { MODE_META, PLAIN, headline, roundDist, subline, tips, voiceLine } from "./advice";
import { RoadScene, fogFromRetention, type TravelMode } from "./RoadScene";

const MODE_ICON = { bus: BusFront, car: Car, cycle: Bike, walk: Footprints };
const STATUS_ICON = { GREEN: CheckCircle2, AMBER: AlertTriangle, RED: AlertOctagon, UNKNOWN: HelpCircle };
const STATUS_CLR: Record<Status, string> = { GREEN: "#50E3B2", AMBER: "#FFB84D", RED: "#FF5768", UNKNOWN: "#A7B4C6" };
const MAIN_PRESETS = ["clear", "dense", "blocked", "recovery"];

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function RoadView({ review, loading }: { review?: ReviewResponse; loading: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<RoadScene | null>(null);
  const [gl] = useState(webglOk);
  const mode = useStore((s) => s.travelMode);
  const setMode = useStore((s) => s.setTravelMode);
  const [dist, setDist] = useState(MODE_META.car.start);
  const [voice, setVoice] = useState(false);
  const why = useStore((s) => s.whyOpen);
  const setWhy = useStore((s) => s.setWhyOpen);
  const [sim, setSim] = useState(false);
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const approval = useStore((s) => s.approval);
  const latched = useStore((s) => s.latched);
  const dataMode = useStore((s) => s.mode);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const lastFog = useRef(0.0004);

  const status: Status = review?.status ?? "GREEN";
  const far = review?.retention?.[2];
  if (status !== "UNKNOWN" && review) lastFog.current = fogFromRetention(far);
  const fog = lastFog.current;
  const inside = dist <= 0;

  // scene lifecycle
  useEffect(() => {
    if (!gl || !host.current) return;
    const s = new RoadScene(host.current);
    scene.current = s;
    return () => {
      s.dispose();
      scene.current = null;
    };
  }, [gl]);

  // approach the camera stretch (demo-accelerated), then loop
  useEffect(() => {
    setDist(MODE_META[mode].start);
  }, [mode]);
  useEffect(() => {
    const kmh = MODE_META[mode].kmh;
    const t = setInterval(() => {
      setDist((d) => {
        const nd = d - (kmh / 3.6) * 0.2 * 5;
        return nd < -320 ? MODE_META[mode].start : nd;
      });
    }, 200);
    return () => clearInterval(t);
  }, [mode]);

  useEffect(() => {
    scene.current?.setParams({
      mode,
      fog,
      status,
      zoneDistance: dist,
      zoneLength: 320,
      reducedMotion: reduced,
      speedMps: (MODE_META[mode].kmh / 3.6) * (mode === "walk" ? 1.6 : 1.2),
    });
  }, [mode, fog, status, dist, reduced]);

  // voice: on status change and at 500 m / 200 m / entering
  const spoken = useRef<string>("");
  useEffect(() => {
    if (!voice || !("speechSynthesis" in window) || !review) return;
    const band = dist <= 0 ? "in" : dist <= 200 ? "200" : dist <= 500 ? "500" : "far";
    const key = `${status}|${band}|${mode}|${lang}`;
    if (key === spoken.current) return;
    if (band === "far" && spoken.current.startsWith(status)) return;
    spoken.current = key;
    const u = new SpeechSynthesisUtterance(voiceLine(status, dist, mode, lang));
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.rate = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }, [voice, status, dist, mode, lang, review]);

  const Icon = STATUS_ICON[status];
  const clr = STATUS_CLR[status];
  const tipList = tips(mode, status, lang);

  // school bus card (driver's bus, or a parent walking to the stop)
  const bus = BUSES.find((b) => b.id === "BUS-7")!;
  const delay = approvedDelay(approval, bus.id);
  const reviewAsked = review?.action === "REQUEST_REVIEW" && review.affected.includes(bus.id) && !delay;
  const stopId = mode === "walk" ? "Market" : bus.stops[0];

  const L = (en: string, hi: string) => (lang === "en" ? en : hi);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A121E]">
      {gl ? (
        <div ref={host} className="absolute inset-0" aria-label="Live 3D view of the road ahead" role="img" />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-fg-3">3D view needs WebGL</div>
      )}
      {/* readable gradient for overlay text */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#070D16]/85 via-[#070D16]/40 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#070D16]/90 via-[#070D16]/50 to-transparent" />
      {status === "UNKNOWN" && <div className="hatch pointer-events-none absolute inset-0 opacity-30" />}

      {/* Alert card */}
      <div className="absolute top-3 left-3 right-3 z-10 sm:top-4 sm:left-4 sm:right-auto sm:w-[430px]">
        <motion.div
          key={status + (inside ? "in" : "")}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={clsx("rounded-2xl border bg-[#070D16]/88 p-4 shadow-2xl backdrop-blur-md", status === "UNKNOWN" && "border-dashed")}
          style={{ borderColor: `${clr}66` }}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: `${clr}1f`, color: clr }}>
              <Icon size={24} strokeWidth={2.4} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] leading-tight font-semibold tracking-tight sm:text-[24px]">{headline(status, inside, lang)}</h1>
              <p className="mt-1 text-[14px] text-fg-2">{subline(dist, lang)}</p>
            </div>
            {loading && <span className="mt-2 size-2 animate-pulse rounded-full bg-ice" aria-label="Updating" />}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[12.5px]">
            <span className="text-fg-3">{L("Visibility", "दृश्यता")}</span>
            <span className={clsx("rounded-md px-2 py-0.5 font-semibold", status === "UNKNOWN" && "hatch")} style={{ color: clr, background: status === "UNKNOWN" ? undefined : `${clr}1a` }}>
              {PLAIN[status][lang]}
            </span>
            {status === "UNKNOWN" && latched && (
              <span className="text-fg-3">
                · {L("last reading", "पिछली जानकारी")}: <span style={{ color: STATUS_CLR[latched.status] }}>{PLAIN[latched.status][lang]}</span>
              </span>
            )}
            <button onClick={() => setWhy(true)} className="ml-auto flex items-center gap-0.5 rounded-md px-2 py-1 font-medium text-ice hover:bg-ice/10">
              {L("Why?", "क्यों?")} <ChevronRight size={14} />
            </button>
          </div>
          <p className="mt-2 border-t border-line pt-2 font-mono text-[10px] leading-relaxed text-fg-3">
            {L("Roadside camera CAM-01", "सड़क किनारे कैमरा CAM-01")} · {dataMode === "live" ? "LIVE" : "SAMPLE"} ·{" "}
            {L("simulated road scene", "सिम्युलेटेड दृश्य")}
          </p>
        </motion.div>
      </div>

      {/* Top-right controls */}
      <div className="absolute top-3 right-3 z-10 hidden flex-col items-end gap-2 sm:top-4 sm:right-4 sm:flex">
        <TopControls voice={voice} setVoice={setVoice} lang={lang} setLang={setLang} />
      </div>

      {/* Speed + mode readout */}
      <div className="pointer-events-none absolute bottom-[150px] left-6 z-10 hidden sm:block">
        <div className="font-mono text-[44px] leading-none font-semibold tnum sm:text-[56px]">{MODE_META[mode].kmh}</div>
        <div className="mt-1 text-[12px] text-fg-2">
          km/h · {MODE_META[mode][lang]} <span className="text-fg-3">({L("simulated", "सिम्युलेटेड")})</span>
        </div>
      </div>

      {/* Distance bar */}
      <div className="pointer-events-none absolute right-6 bottom-[150px] z-10 hidden w-56 sm:block">
        <div className="flex justify-between text-[11px] text-fg-3">
          <span>{L("Camera stretch", "कैमरा वाला हिस्सा")}</span>
          <span className="font-mono tnum text-fg">{inside ? L("here", "यहीं") : roundDist(dist)}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${Math.min(100, Math.max(0, 100 - (dist / MODE_META[mode].start) * 100))}%`, background: clr }} />
        </div>
      </div>

      {/* Bottom sheet */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-3 sm:p-4">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-2.5 lg:flex-row lg:items-end">
          <div className="flex flex-1 flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {tipList.map((t) => (
                <span key={t} className="rounded-full border border-white/15 bg-[#070D16]/80 px-3 py-1.5 text-[13.5px] backdrop-blur">
                  {t}
                </span>
              ))}
            </div>
            {(mode === "bus" || mode === "walk") && (
              <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-[#070D16]/85 px-3 py-2.5 backdrop-blur">
                <BusFront size={18} className="shrink-0 text-warn" />
                <div className="min-w-0 flex-1 text-[13px] leading-snug">
                  <div className="font-semibold">
                    {mode === "walk" ? L(`Aarav's bus · ${bus.id}`, `आरव की बस · ${bus.id}`) : L(`Your route · ${bus.id}`, `आपका रूट · ${bus.id}`)}
                  </div>
                  <div className="text-fg-2">
                    {STOPS[stopId].name}{" "}
                    {delay ? (
                      <>
                        <span className="text-fg-3 line-through">{fmtTime(bus.times[stopId])}</span> → <span className="font-semibold text-warn">{fmtTime(bus.times[stopId] + delay)}</span>{" "}
                        <span className="text-fg-3">· {L(`+${delay} min, approved by school`, `+${delay} मिनट, स्कूल द्वारा मंज़ूर`)}</span>
                      </>
                    ) : reviewAsked ? (
                      <>
                        {fmtTime(bus.times[stopId])} · <span className="text-warn">{L("school is reviewing this departure", "स्कूल इस रवानगी की समीक्षा कर रहा है")}</span>
                      </>
                    ) : (
                      <>
                        {fmtTime(bus.times[stopId])} · {L("no change from school", "स्कूल से कोई बदलाव नहीं")}
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label={L("Travel mode", "यात्रा का तरीका")} className="flex flex-1 rounded-2xl border border-white/12 bg-[#070D16]/88 p-1 backdrop-blur lg:flex-none">
              {(Object.keys(MODE_META) as TravelMode[]).map((m) => {
                const MI = MODE_ICON[m];
                return (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    className={clsx("flex flex-1 flex-col items-center gap-0.5 rounded-xl px-3 py-2 text-[11.5px] lg:flex-none", mode === m ? "bg-ice text-ink-900" : "text-fg-2 hover:text-fg")}
                  >
                    <MI size={20} />
                    {MODE_META[m][lang]}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col gap-2 sm:hidden">
              <TopControls voice={voice} setVoice={setVoice} lang={lang} setLang={setLang} compact />
            </div>
            <button
              onClick={() => setSim(!sim)}
              aria-expanded={sim}
              className={clsx("grid size-[60px] shrink-0 place-items-center rounded-2xl border backdrop-blur", sim ? "border-warn/60 bg-warn/15 text-warn" : "border-white/12 bg-[#070D16]/88 text-fg-2")}
              title="Demo controls: simulate weather"
              aria-label="Demo controls"
            >
              <SlidersHorizontal size={20} />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>{sim && <SimPanel onClose={() => setSim(false)} />}</AnimatePresence>
      <AnimatePresence>{why && <WhySheet review={review} onClose={() => setWhy(false)} />}</AnimatePresence>
    </div>
  );
}

function TopControls({ voice, setVoice, lang, setLang, compact }: { voice: boolean; setVoice(v: boolean): void; lang: "en" | "hi"; setLang(l: "en" | "hi"): void; compact?: boolean }) {
  return (
    <>
      <button
        onClick={() => {
          if (voice) window.speechSynthesis?.cancel();
          setVoice(!voice);
        }}
        aria-pressed={voice}
        className={clsx(
          "flex items-center gap-2 rounded-xl border backdrop-blur",
          compact ? "size-[26px] justify-center p-0" : "px-3 py-2 text-[13px]",
          voice ? "border-ice/60 bg-ice/15 text-ice" : "border-white/12 bg-[#070D16]/85 text-fg-2",
        )}
        aria-label={voice ? "Turn voice alerts off" : "Turn voice alerts on"}
      >
        {voice ? <Volume2 size={compact ? 14 : 16} /> : <VolumeX size={compact ? 14 : 16} />}
        {!compact && (voice ? (lang === "en" ? "Voice on" : "आवाज़ चालू") : lang === "en" ? "Voice off" : "आवाज़ बंद")}
      </button>
      <div role="radiogroup" aria-label="Language" className={clsx("flex rounded-xl border border-white/12 bg-[#070D16]/85 backdrop-blur", compact ? "p-0" : "p-0.5")}>
        {(["en", "hi"] as const).map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={lang === l}
            onClick={() => setLang(l)}
            className={clsx("rounded-lg font-semibold", compact ? "px-1 text-[10px]" : "px-2.5 py-1 text-[12px]", lang === l ? "bg-white text-ink-900" : "text-fg-2")}
          >
            {l === "en" ? "EN" : "हिं"}
          </button>
        ))}
      </div>
    </>
  );
}

function SimPanel({ onClose }: { onClose(): void }) {
  const density = useStore((s) => s.density);
  const scenario = useStore((s) => s.scenario);
  const presetId = useStore((s) => s.presetId);
  const setDensity = useStore((s) => s.setDensity);
  const setScenario = useStore((s) => s.setScenario);
  const [more, setMore] = useState(false);
  const fault = !["fog", "partial", "glare"].includes(scenario);
  const shown = more ? PRESETS : PRESETS.filter((p) => MAIN_PRESETS.includes(p.id));
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      className="absolute right-3 bottom-[200px] left-3 z-20 rounded-2xl border border-warn/40 bg-[#070D16]/95 p-4 backdrop-blur sm:right-4 sm:bottom-[110px] sm:left-auto sm:w-[380px]"
    >
      <div className="flex items-center gap-2">
        <CloudFog size={16} className="text-warn" />
        <span className="text-[13px] font-semibold">Simulate weather</span>
        <span className="font-mono text-[9.5px] tracking-wide text-warn/90">DEMO CONTROL</span>
        <button onClick={onClose} className="ml-auto text-fg-3 hover:text-fg" aria-label="Close">
          <X size={16} />
        </button>
      </div>
      <p className="mt-1 text-[11.5px] text-fg-3">Changes the camera's simulated scene. The reading comes back from the vision model.</p>
      <label htmlFor="sim-d" className="mt-3 flex justify-between text-[12px] text-fg-2">
        Fog density <span className="font-mono text-fg">{fault ? "—" : density.toFixed(2)}</span>
      </label>
      <input id="sim-d" type="range" className="range" min={0} max={1} step={0.05} value={density} disabled={fault} onChange={(e) => setDensity(+e.target.value)} />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {shown.map((p) => (
          <button
            key={p.id}
            onClick={() => setScenario(p.scenario, p.density, p.id)}
            aria-pressed={presetId === p.id}
            className={clsx("rounded-lg border px-2.5 py-1.5 text-[12px]", presetId === p.id ? "border-ice/60 bg-ice/10 text-fg" : "border-line text-fg-2 hover:text-fg")}
          >
            {p.label}
          </button>
        ))}
        <button onClick={() => setMore(!more)} className="rounded-lg px-2 py-1.5 text-[12px] text-ice">
          {more ? "Fewer" : "More…"}
        </button>
      </div>
    </motion.div>
  );
}

function WhySheet({ review, onClose }: { review?: ReviewResponse; onClose(): void }) {
  const lang = useStore((s) => s.lang);
  const L = (en: string, hi: string) => (lang === "en" ? en : hi);
  const haze = review?.trace.find((t) => t.tool === "test_haze")?.result as { favours_depth?: boolean } | undefined;
  const routes = review?.trace.find((t) => t.tool === "trace_routes")?.result as { buses?: string[] } | undefined;
  const steps: { ok: boolean | null; text: string }[] = review
    ? [
        { ok: review.status !== "UNKNOWN", text: review.status === "UNKNOWN" ? L("The camera image can't be trusted (covered, blurred or stale)", "कैमरे की तस्वीर भरोसेमंद नहीं (ढका, धुंधला या पुराना)") : L("The camera image is fresh and usable", "कैमरे की तस्वीर ताज़ा और इस्तेमाल लायक है") },
        ...(haze && "favours_depth" in haze
          ? [{ ok: !!haze.favours_depth, text: haze.favours_depth ? L("Far objects faded more than near ones: that is fog, not a dirty lens", "दूर की चीज़ें पास से ज़्यादा धुंधली: यह कोहरा है, गंदा लेंस नहीं") : L("The fading doesn't look like fog", "धुंधलापन कोहरे जैसा नहीं") }]
          : []),
        ...(routes?.buses ? [{ ok: null, text: L(`School buses on this road: ${routes.buses.join(", ") || "none"}`, `इस सड़क पर स्कूल बसें: ${routes.buses.join(", ") || "कोई नहीं"}`) }] : []),
      ]
    : [];
  return (
    <>
      <motion.div className="absolute inset-0 z-30 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.aside
        role="dialog"
        aria-label="Why this alert"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="scroll-thin absolute inset-x-0 bottom-0 z-40 max-h-[88%] overflow-y-auto rounded-t-3xl border-t border-line-strong bg-ink-900 p-5 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:w-[440px] sm:rounded-3xl sm:border"
      >
        <div className="flex items-center gap-2">
          <Info size={16} className="text-ice" />
          <h2 className="text-[16px] font-semibold">{L("How MargDrishti knows", "MargDrishti को कैसे पता चला")}</h2>
          <button onClick={onClose} className="ml-auto text-fg-3 hover:text-fg" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-fg-2">
          {L(
            "A roadside camera compares today's view with a clear-day photo. Fog hides far things first, so it checks near, middle and far landmarks separately.",
            "सड़क किनारे का कैमरा आज की तस्वीर की तुलना साफ़ दिन की तस्वीर से करता है। कोहरे में दूर की चीज़ें पहले छिपती हैं, इसलिए पास, बीच और दूर की निशानियाँ अलग-अलग जाँची जाती हैं।",
          )}
        </p>
        <div className="mt-4">
          <CompareSlider review={review} />
        </div>
        <div className="mt-4">
          <RetentionBars review={review} />
        </div>
        <ol className="mt-4 space-y-2">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-2.5 rounded-xl border border-line bg-ink-850 px-3 py-2.5 text-[13px] leading-snug">
              <span className={clsx("mt-0.5 size-2 shrink-0 rounded-full", s.ok === null ? "bg-ice" : s.ok ? "bg-mint" : "bg-unknown")} />
              {s.text}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[11px] leading-relaxed text-fg-3">
          {L(
            "Demo uses one simulated camera on Canal Road. In service, readings would come from government roadside and highway cameras. Roads without a camera show no reading, never 'clear'.",
            "डेमो में कैनाल रोड पर एक सिम्युलेटेड कैमरा है। असल सेवा में जानकारी सरकारी सड़क और हाईवे कैमरों से आएगी। जहाँ कैमरा नहीं, वहाँ 'साफ़' नहीं बल्कि 'जानकारी नहीं' दिखेगा।",
          )}
        </p>
        <a href="#/dispatch" className="mt-3 inline-flex items-center gap-1 text-[12.5px] text-ice hover:underline">
          {L("Open the full dispatcher view", "पूरा डिस्पैचर व्यू खोलें")} <ChevronRight size={13} />
        </a>
      </motion.aside>
    </>
  );
}
