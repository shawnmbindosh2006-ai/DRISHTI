# PARALLAX — final three-hour sprint

**Goal:** Record a convincing, repeatable demo of spatial road intelligence, backed by honest evidence. Do not imply that synthetic accuracy is real-world performance, that a risk label is a driving clearance, or that a preview was delivered to a parent.

## Parallel ownership

| Time | Shawn / AI + backend | Surya / frontend (`web/`) | Third teammate / AWS + evidence |
| --- | --- | --- | --- |
| 00:00–00:45 | Confirm `/v1/corridor` and exposure correction responses; supply reproducible example and stress evidence | Add corridor intelligence panel using `corridor.json` and `/v1/corridor` | Inspect existing SAM stack, permissions, budget and enabled services; choose authenticated local or live demo path |
| 00:45–01:30 | Make an explicit demo-safe aligned-camera-pair diagnostic or show the existing CLI with licensed inputs; do not retrain without independent data | Visualize conflicting cameras, missing evidence, and prioritization for one versus two inspections; expose raw retention versus corrected evidence | Run the AWS emulation checks; if an authorized account is ready, perform one signed live review and approval preview. Record verifiable service output |
| 01:30–02:15 | Produce a concise measured comparison: same synthetic cases, 24 versus 8 errors among 278 scored frames; document abstentions and limitations | Integrate the corridor story into Guided demo; test one failure and recovery workflow at desktop and phone widths | Record architecture and deployment proof (IAM, Lambda, DynamoDB, S3, Polly, CloudWatch, Bedrock only if actually invoked); prepare teardown and fallback |
| 02:15–03:00 | Freeze API, run backend tests and review the final README | Freeze UI; build, check against the fresh backend and capture screenshots at 1440p | Rehearse the single narrative; prepare screen capture, captions and backup offline HTML |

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
