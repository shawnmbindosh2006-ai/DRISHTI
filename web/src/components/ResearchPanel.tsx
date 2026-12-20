import clsx from "clsx";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, TriangleAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Section, Skeleton, Tip } from "./ui";

/**
 * Measured results, read from the repository's own evaluation files
 * (exposure_results.json, camera_eval.json, evaluation.json, *_stress.json)
 * bundled at build time by web/scripts/record_fixtures.py. Nothing here is
 * estimated in the browser, and every number is from synthetic frames only.
 */
interface ExposureRow {
  gain: number;
  frames: number;
  abstained: number;
  raw_errors: number;
  adjusted_errors: number;
  applied: number;
}
interface EvalRow {
  domain: string;
  split: string;
  train: number;
  test: number;
  accuracy_on_scored: number;
  classes: string[];
  confusion_actual_rows: number[][];
}
interface StressRow {
  total: number;
  correct_label: number;
  unknown: number;
  wrong_label: number;
  required_unknown: boolean;
}
interface Evidence {
  exposure: ExposureRow[];
  camera_eval: EvalRow;
  baseline_eval: EvalRow;
  stress: Record<"baseline" | "corrected" | "current", Record<string, StressRow>>;
}

const useEvidence = () =>
  useQuery({
    queryKey: ["evidence"],
    queryFn: async () => {
      const r = await fetch(`${import.meta.env.BASE_URL}sample/evidence.json`);
      if (!r.ok) throw new Error("evidence.json missing");
      return (await r.json()) as Evidence;
    },
    staleTime: Infinity,
  });

const PERTURB: Record<string, string> = {
  nominal: "Nothing wrong",
  dim: "Darker exposure",
  bright: "Brighter exposure",
  shift: "Camera nudged one pixel",
  partial: "Part of the lens covered",
  blur: "Lens out of focus",
};

export function ResearchPanel() {
  const q = useEvidence();
  if (q.isLoading) return <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full" />)}</div>;
  if (q.isError || !q.data)
    return <div className="m-4 rounded-md border border-crit/40 bg-crit/5 p-3 text-[12.5px] text-crit">Could not load the measured results.</div>;
  const d = q.data;

  const scored = d.exposure.reduce((n, r) => n + r.frames - r.abstained, 0);
  const raw = d.exposure.reduce((n, r) => n + r.raw_errors, 0);
  const adj = d.exposure.reduce((n, r) => n + r.adjusted_errors, 0);
  const abstained = d.exposure.reduce((n, r) => n + r.abstained, 0);
  const chart = d.exposure.map((r) => ({
    gain: `×${r.gain}`,
    raw: r.raw_errors,
    adjusted: r.adjusted_errors,
    applied: r.applied,
  }));

  return (
    <div>
      <Section title="Why exposure matters" right={<span className="font-mono text-[10px] text-fg-3">paired ablation</span>}>
        <p className="text-[12.5px] leading-relaxed text-fg-2">
          Fog removes distant contrast. So does turning the camera's brightness up or down. If the model cannot tell them apart it will call a
          sunlit morning "foggy". We measured that directly: the same 41 fog levels were rendered at seven camera gains, scored once on the raw
          measurements and once after fitting out a global lighting change.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Metric k="Frames scored" v={scored} sub={`${abstained} abstained`} />
          <Metric k="Errors, raw" v={raw} tone="crit" />
          <Metric k="Errors, corrected" v={adj} tone="ok" sub={`−${Math.round((1 - adj / raw) * 100)}%`} />
        </div>
      </Section>

      <Section title="Errors at each camera gain">
        <div className="h-52" aria-label="Classification errors before and after exposure correction, by camera gain">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 6, right: 8, bottom: 0, left: -24 }}>
              <CartesianGrid stroke="#1c2c40" vertical={false} />
              <XAxis dataKey="gain" tick={{ fill: "#64748b", fontSize: 10 }} stroke="#1c2c40" />
              <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 10 }} stroke="#1c2c40" />
              <Tooltip
                contentStyle={{ background: "#050a12", border: "1px solid #2a405a", fontSize: 11 }}
                formatter={(v, n) => [`${v} of 41 frames`, n === "raw" ? "Raw" : "After correction"]}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === "raw" ? "Raw" : "After correction")} />
              <Bar dataKey="raw" fill="#FF5768" radius={[2, 2, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="adjusted" fill="#50E3B2" radius={[2, 2, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-fg-3">
          Gain ×1.0 is the reference lighting, where both columns are zero. The correction is only applied when the fit supports it, so at
          near-normal gains it does nothing and cannot invent an improvement.
        </p>
      </Section>

      <Section title="Does a camera fault still look like fog?">
        <p className="mb-2.5 text-[12.5px] leading-relaxed text-fg-2">
          A covered or nudged lens must produce <b>no reading</b>, not a fog estimate. These counts come from the repository's stress run over
          21 fog levels per perturbation.
        </p>
        <table className="w-full text-[11.5px]">
          <thead>
            <tr className="text-left text-[9.5px] text-fg-3 uppercase">
              <th className="pb-1 font-normal">Perturbation</th>
              <th className="pb-1 text-right font-normal">Wrong before</th>
              <th className="pb-1 text-right font-normal">Wrong now</th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(PERTURB).map((k) => {
              const b = d.stress.baseline[k];
              const c = d.stress.current[k];
              if (!b || !c) return null;
              const better = c.wrong_label < b.wrong_label;
              return (
                <tr key={k} className="border-t border-line/60">
                  <td className="py-1">
                    {PERTURB[k]}
                    {c.required_unknown && (
                      <Tip label="For this fault the only correct behaviour is to abstain">
                        <span className="ml-1 font-mono text-[9px] text-fg-3">must abstain</span>
                      </Tip>
                    )}
                  </td>
                  <td className="py-1 text-right font-mono tnum text-fg-3">{b.wrong_label}/{b.total}</td>
                  <td className={clsx("py-1 text-right font-mono tnum", better ? "text-mint" : c.wrong_label ? "text-warn" : "text-fg")}>
                    {c.wrong_label}/{c.total}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-fg-3">
          <ShieldAlert size={13} className="mt-0.5 shrink-0" />
          Brighter exposure is the honest weak spot: the detector now abstains on 17 of 21 of those frames rather than guessing. Lost coverage,
          not a wrong answer.
        </p>
      </Section>

      <Section title="Classifier accuracy" right={<span className="font-mono text-[10px] text-warn/90">SYNTHETIC ONLY</span>}>
        <div className="space-y-2">
          {[
            { k: "Per-camera head", e: d.camera_eval },
            { k: "Procedural baseline", e: d.baseline_eval },
          ].map(({ k, e }) => (
            <div key={k} className="rounded-md border border-line bg-ink-850 px-3 py-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[12.5px] font-medium">{k}</span>
                <span className="font-mono text-[14px] font-semibold tnum">{(e.accuracy_on_scored * 100).toFixed(2)}%</span>
              </div>
              <p className="mt-0.5 text-[11px] text-fg-3">
                {e.split} · {e.train} train / {e.test} test frames
              </p>
              <div className="mt-2 grid grid-cols-[auto_repeat(3,1fr)] gap-x-1.5 gap-y-0.5 font-mono text-[10.5px]">
                <span />
                {e.classes.map((c) => (
                  <span key={c} className="text-center text-fg-3">
                    {c[0]}
                  </span>
                ))}
                {e.confusion_actual_rows.map((row, i) => (
                  <Row key={i} label={e.classes[i]} row={row} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2.5 flex items-start gap-1.5 rounded-md border border-warn/30 bg-warn/5 px-2.5 py-2 text-[11.5px] leading-relaxed text-warn/90">
          <TriangleAlert size={13} className="mt-0.5 shrink-0" />
          These are simulator bins, not metres of visibility and not road safety. Both splits share the same atmospheric model and scene
          geometry, so they measure consistency, not real-weather accuracy. Field validation needs licensed aligned frames and independent
          labels.
        </p>
      </Section>

      <Section title="How to reproduce" className="border-b-0">
        <ol className="space-y-1 text-[11.5px] leading-relaxed text-fg-2">
          <li>
            <span className="text-fg-3">1.</span> <code className="font-mono">python exposure_eval.py</code> → the paired ablation above
          </li>
          <li>
            <span className="text-fg-3">2.</span> <code className="font-mono">python stress.py</code> → the perturbation table
          </li>
          <li>
            <span className="text-fg-3">3.</span> <code className="font-mono">python train.py --demo</code> → retrain the per-camera head
          </li>
          <li>
            <span className="text-fg-3">4.</span> <code className="font-mono">python inspect_camera.py data/clear.jpg runs/depth.npy</code> → run the
            same investigation on a real aligned camera pair
          </li>
        </ol>
      </Section>
    </div>
  );
}

function Metric({ k, v, sub, tone }: { k: string; v: number; sub?: string; tone?: "crit" | "ok" }) {
  return (
    <div className="rounded-md border border-line bg-ink-850 px-2.5 py-2">
      <div className="text-[9.5px] text-fg-3 uppercase">{k}</div>
      <div
        className={clsx("mt-0.5 font-mono text-[20px] leading-none font-semibold tnum", tone === "crit" && "text-crit", tone === "ok" && "text-mint")}
      >
        {v}
      </div>
      {sub && <div className="mt-0.5 text-[10px] text-fg-3">{sub}</div>}
    </div>
  );
}

function Row({ label, row }: { label: string; row: number[] }) {
  const total = row.reduce((a, b) => a + b, 0);
  return (
    <>
      <span className="text-fg-3">{label}</span>
      {row.map((n, j) => (
        <span
          key={j}
          className={clsx("rounded py-0.5 text-center", n === 0 ? "text-fg-3" : label[0] === ["G", "A", "R"][j] ? "bg-mint/15 text-mint" : "bg-crit/20 text-crit")}
          title={`${n} of ${total}`}
        >
          {n}
        </span>
      ))}
    </>
  );
}
