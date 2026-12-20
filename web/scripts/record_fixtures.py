"""Record real backend outputs for the frontend's SAMPLE mode.

Runs the repository's own dispatch.review and timeline.timeline (no network,
no randomness beyond incident ids) and writes them to web/public/sample/.
Every SAMPLE value shown in the UI therefore comes from the actual model,
recorded at a fixed density grid. Re-run after the model changes:

    python3 web/scripts/record_fixtures.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "web" / "public" / "sample"
sys.path.insert(0, str(ROOT))

from dispatch import review, CONTRACT  # noqa: E402
from timeline import timeline  # noqa: E402
from corridor import corridor  # noqa: E402

OUT.mkdir(parents=True, exist_ok=True)
routes = CONTRACT["request"]["routes"]
statics = {}


def strip(r):
    statics["reference"] = r.pop("reference")
    statics["depth"] = r.pop("depth")
    r.pop("incident")
    r.pop("expires")
    return r


grid = [round(i * 0.05, 2) for i in range(21)]
coarse = [round(i * 0.1, 1) for i in range(11)]
frames = {}
for scenario, densities in [("fog", grid), ("partial", coarse), ("glare", coarse),
                            ("clear", [0.0]), ("blocked", [0.0]), ("blur", [0.0]),
                            ("stale", [0.0])]:
    frames[scenario] = {}
    for d in densities:
        r = review({"scenario": scenario, "density": d, "routes": routes})
        frames[scenario][f"{d:.2f}"] = strip(r)
    (OUT / f"review-{scenario}.json").write_text(json.dumps(frames[scenario]))

(OUT / "static.json").write_text(json.dumps(statics))

# Raw per-frame classifier output used by the timeline state machine.
single = {}
for d in grid:
    p = timeline({"frames": [d]})["points"][0]
    single[f"{d:.2f}"] = {k: p[k] for k in ("status", "retention", "reason")}
for fault in ("blocked", "blur", "stale"):
    p = timeline({"frames": [fault]})["points"][0]
    single[fault] = {k: p[k] for k in ("status", "retention", "reason")}

presets = {
    "contract": [0.1, 0.65, 0.85, "blocked", 0.1, 0.1, 0.1],
    "dense_morning": [0.05, 0.15, 0.35, 0.6, 0.8, 0.9, 0.9, 0.85, 0.6, 0.35, 0.15, 0.1, 0.05, 0.05],
    "obstruction": [0.1, 0.7, 0.85, "blocked", "blocked", 0.85, 0.6, 0.25, 0.1, 0.1, 0.05],
    "sudden": [0.05, 0.05, 0.1, 0.9, 0.95, 0.9, 0.85, 0.85],
    "stale": [0.1, 0.55, "stale", "stale", 0.6, 0.85, 0.85],
}
recorded = {k: {"frames": v, "response": timeline({"frames": v})} for k, v in presets.items()}
(OUT / "timeline.json").write_text(json.dumps({"single": single, "presets": recorded}))
# Corridor: the repository fixture at every inspection budget, plus a
# "both cameras agree" variant so the UI can show conflict vs agreement.
base = json.loads((ROOT / "corridor.json").read_text())
corr = {"request": base, "budgets": {}}
for b in range(0, 5):
    corr["budgets"][str(b)] = corridor({**base, "budget": b})
agree = json.loads(json.dumps(base))
for c in agree["cameras"]:
    if c["camera"] == "CAM-02":
        c["frames"] = [0.2, 0.75, 0.9]
corr["variants"] = {
    "agree": {"request": agree, "response": corridor({**agree, "budget": 1})},
}
(OUT / "corridor.json").write_text(json.dumps(corr))

# Measured results, copied verbatim from the repository's own evaluation files.
evidence = {
    "exposure": json.loads((ROOT / "exposure_results.json").read_text()),
    "camera_eval": json.loads((ROOT / "camera_eval.json").read_text()),
    "baseline_eval": json.loads((ROOT / "evaluation.json").read_text()),
    "stress": {
        k: json.loads((ROOT / f"{v}.json").read_text())
        for k, v in [("baseline", "baseline_stress"), ("corrected", "corrected_stress"), ("current", "stress_results")]
    },
}
(OUT / "evidence.json").write_text(json.dumps(evidence))

print("wrote", sorted(p.name for p in OUT.iterdir()))
