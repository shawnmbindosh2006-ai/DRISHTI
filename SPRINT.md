# MargDrishti — final three-hour sprint

**Goal:** Record a convincing, repeatable demo of spatial road intelligence, backed by honest evidence. Do not imply that synthetic accuracy is real-world performance, that a risk label is a driving clearance, or that a preview was delivered to a parent.

## Ownership and timeboxes

Surya owns the implementation sprint across frontend, backend and authorized AWS verification. Shawn studies the project, prepares the pitch and handles the video after the code freeze. Third teammate can assist with AWS evidence if available. Branding is already finished.

| Elapsed | Implementation milestone |
| --- | --- |
| 00:00–00:55 | Pull main and integrate `/v1/corridor` with an interactive corridor intelligence panel. Show conflicting camera evidence, missing observations, and one-versus-two inspection budget results using `corridor.json`. Support explicit SAMPLE and LIVE modes. |
| 00:55–01:40 | Visualize depth, raw retention versus exposure compensation, the actual investigation trace and the paired benchmark. If feasible, show a local aligned-camera pair diagnostic with appropriately licensed images. |
| 01:40–02:25 | Verify AWS emulation, inspect available authorized AWS services and demonstrate a signed live review/preview only if access and budget are ready. Document genuine service output versus configuration. |
| 02:25–03:00 | Integrate the corridor story into the Guided demo; polish the 3D experience where time permits; freeze code, run tests and build, verify live local integration, refresh screenshots and push final main/PR. Provide startup commands and limitations to Shawn. |

Push a working checkpoint after each milestone. Do not force-push or overwrite concurrent changes. If AWS access is unavailable, proceed immediately with the emulated path and invest the recovered time in testing and the reviewer journey.

## Highest-value acceptance criteria

1. **Corridor intelligence:** conflicting camera evidence does not become a green reading; an exact coverage optimizer prioritizes distinct routes without double-counting. Show how an extra inspection slot changes the covered stop visits. This is a model diagnostic, not dispatch authorization.
2. **Honest cloud proof:** show the actual result of one AWS invocation if authorized and available. Otherwise show the existing emulated integration, label it clearly, and keep the video runnable offline. Never expose keys or real child data. No resource provisioning without an authorized budget.
3. **Scientific evidence:** compare raw versus corrected global lighting on the same synthetic frames; clearly state the fixed-scene limitation. A real-camera sample is qualitative unless aligned reference, labels and independent evaluation exist.
4. **Reviewer journey:** road warning → dispatcher evidence → corridor prioritization → human delay preview → parent phone → camera obstruction and latched warning. Distinguish SAMPLE from LIVE at all times.
5. **Reliability:** fresh clone install/build, local health and review checks, no stale branding in screenshots, no unhandled browser errors, no fake delivery, no forced network dependency in the fallback demo.

## Scope cuts

Do not attempt a new foundation model, arbitrary live vehicle telemetry, automatic rerouting, real notifications, full-scale infrastructure migration, or a browser-to-IAM integration without a proper authenticated proxy. No unvalidated accuracy/safety claims. These would consume the remaining time and weaken the demo.

## Video structure after the freeze

0–15s: problem and product name. 15–45s: model-driven road warning and depth evidence. 45–75s: corridor conflict/priority and dispatch action. 75–100s: approved bilingual parent preview and fault handling. 100–120s: verified architecture, measured synthetic results, limitations, team and GitHub link. Adjust the total to the event's actual submission limit.
