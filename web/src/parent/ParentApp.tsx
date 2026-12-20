import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BusFront, Check, MapPin, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { BUSES, CHILDREN, STOPS, busState, fmtTime } from "../data/network";
import { approvedDelay, useStore } from "../state/store";
import { Logo } from "../components/ui";

const T = {
  en: {
    title: "School bus",
    child: "Child",
    bus: "Bus",
    stop: "Pickup point",
    scheduled: "Scheduled pickup",
    updated: "Updated pickup",
    onTime: "No change from school",
    delay: "Delay notice from school",
    progress: "Bus progress",
    waiting: "Not yet departed",
    enroute: "On the way",
    arrived: "Reached school",
    history: "Notifications",
    none: "No notifications yet.",
    ack: "I have seen this",
    acked: "Seen",
    listen: "Listen",
    preview: "PREVIEW · not delivered",
    sample: "Sample family · fictitious",
  },
  hi: {
    title: "स्कूल बस",
    child: "बच्चा",
    bus: "बस",
    stop: "पिकअप स्थान",
    scheduled: "तय समय",
    updated: "नया समय",
    onTime: "स्कूल से कोई बदलाव नहीं",
    delay: "स्कूल से देरी की सूचना",
    progress: "बस की स्थिति",
    waiting: "अभी रवाना नहीं हुई",
    enroute: "रास्ते में",
    arrived: "स्कूल पहुँच गई",
    history: "सूचनाएँ",
    none: "अभी कोई सूचना नहीं।",
    ack: "मैंने देख लिया",
    acked: "देख लिया",
    listen: "सुनें",
    preview: "प्रीव्यू · भेजा नहीं गया",
    sample: "नमूना परिवार · काल्पनिक",
  },
};

export function ParentApp({ framed }: { framed?: boolean }) {
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const approval = useStore((s) => s.approval);
  const sim = useStore((s) => s.simMinutes);
  const [childId, setChildId] = useState("c1");
  const [acked, setAcked] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const t = T[lang];
  const child = CHILDREN.find((c) => c.id === childId)!;
  const bus = BUSES.find((b) => b.id === child.bus)!;
  const delay = approvedDelay(approval, bus.id);
  const sched = bus.times[child.stop];
  const st = busState(bus, sim, delay);
  const notice = approval.state === "approved" && approval.response.affected.includes(bus.id) ? approval : null;
  const noticeKey = notice ? `${notice.incident}-${bus.id}` : null;
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => () => void (canSpeak && window.speechSynthesis.cancel()), [canSpeak]);

  const speak = () => {
    if (!notice || !canSpeak) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(lang === "hi" ? notice.response.hindi : notice.response.message);
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  return (
    <div className={clsx("flex h-full flex-col bg-[#F4F7FA] text-[#0D1724]", !framed && "min-h-dvh")} lang={lang}>
      <header className="flex items-center gap-2 bg-[#070D16] px-4 pt-3 pb-3 text-white">
        <Logo size={24} />
        <div className="flex-1">
          <div className="text-[15px] font-semibold">MargDrishti · {t.title}</div>
          <div className="text-[10.5px] text-[#94A3B8]">{t.sample}</div>
        </div>
        <div className="flex rounded-full bg-white/10 p-0.5 text-[12px] font-semibold" role="radiogroup" aria-label="Language">
          {(["en", "hi"] as const).map((l) => (
            <button
              key={l}
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
              className={clsx("rounded-full px-2.5 py-1", lang === l ? "bg-white text-[#070D16]" : "text-white/70")}
            >
              {l === "en" ? "EN" : "हिं"}
            </button>
          ))}
        </div>
      </header>

      <div className="flex gap-1.5 overflow-x-auto bg-white px-3 py-2 shadow-sm" role="tablist" aria-label={t.child}>
        {CHILDREN.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={c.id === childId}
            onClick={() => setChildId(c.id)}
            className={clsx("shrink-0 rounded-full border px-3 py-1.5 text-[13px]", c.id === childId ? "border-[#0D1724] bg-[#0D1724] text-white" : "border-[#D5DEE8] text-[#334155]")}
          >
            {c.name}
          </button>
        ))}
      </div>

      <main className="flex-1 space-y-3 overflow-y-auto p-3">
        <AnimatePresence mode="popLayout">
          {notice ? (
            <motion.section
              key={noticeKey}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-2xl border-2 border-[#F59E0B] bg-[#FFF7E8] p-4"
              aria-live="polite"
            >
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#92400E]">
                <Bell size={16} /> {t.delay}
              </div>
              <p className="mt-2 text-[20px] leading-snug font-semibold">{lang === "hi" ? notice.response.hindi : notice.response.message}</p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={speak}
                  disabled={!canSpeak}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0D1724] py-3 text-[15px] font-semibold text-white disabled:opacity-40"
                >
                  {speaking ? <VolumeX size={18} /> : <Volume2 size={18} />} {t.listen}
                </button>
                <button
                  onClick={() => setAcked(noticeKey)}
                  className={clsx(
                    "flex flex-1 items-center justify-center gap-2 rounded-xl border-2 py-3 text-[15px] font-semibold",
                    acked === noticeKey ? "border-[#059669] bg-[#ECFDF5] text-[#047857]" : "border-[#0D1724] text-[#0D1724]",
                  )}
                >
                  <Check size={18} /> {acked === noticeKey ? t.acked : t.ack}
                </button>
              </div>
              <p className="mt-2.5 font-mono text-[10px] text-[#92400E]/80">
                {t.preview} · delivery: {notice.response.delivery}
                {canSpeak ? " · device voice" : ""}
              </p>
            </motion.section>
          ) : (
            <motion.section key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-[#047857]">
                <Check size={18} /> {t.onTime}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.bus} value={bus.id} icon={<BusFront size={15} />} />
            <Field label={t.stop} value={STOPS[child.stop].name} icon={<MapPin size={15} />} />
            <Field label={t.scheduled} value={fmtTime(sched)} strike={!!delay} />
            <Field label={t.updated} value={fmtTime(sched + delay)} highlight={!!delay} />
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-semibold">{t.progress}</span>
            <span className="text-[#475569]">{t[st.phase as "waiting" | "enroute" | "arrived"]}</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E2E8F0]">
            <div className="h-full rounded-full bg-[#0D1724] transition-[width] duration-700" style={{ width: `${Math.max(3, st.progress * 100)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#64748B]">
            <span>{fmtTime(sched + delay)}</span>
            <span>{fmtTime(bus.arrive + delay)}</span>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="text-[13px] font-semibold">{t.history}</div>
          {notice ? (
            <div className="mt-2 flex items-start gap-2 border-t border-[#E2E8F0] pt-2 text-[13px]">
              <span className="font-mono text-[11px] text-[#64748B]">{fmtTime(notice.sim)}</span>
              <span className="flex-1">{lang === "hi" ? notice.response.hindi : notice.response.message}</span>
              {acked === noticeKey && <Check size={14} className="text-[#059669]" />}
            </div>
          ) : (
            <p className="mt-1.5 text-[13px] text-[#64748B]">{t.none}</p>
          )}
        </section>
      </main>
    </div>
  );
}

function Field({ label, value, icon, strike, highlight }: { label: string; value: string; icon?: React.ReactNode; strike?: boolean; highlight?: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-1 text-[11.5px] text-[#64748B]">
        {icon}
        {label}
      </div>
      <div className={clsx("mt-0.5 text-[18px] font-semibold tnum", strike && "text-[#94A3B8] line-through", highlight && "text-[#B45309]")}>{value}</div>
    </div>
  );
}
