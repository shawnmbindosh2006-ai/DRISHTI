# MargDrishti · Transport command (web/)

Dispatcher and parent frontend for **MargDrishti** · Team Arctic_FROGs · AWS × WeMakeDevs Winter Hacks 2026.

It opens on a **live 3D road view** for people on the move (school bus driver, car, cycle, walking): one plain warning, the distance to the foggy stretch, what to do, and optional voice alerts in English or Hindi. A **Dispatcher** tab shows the map of a simulated school-bus network in Sonipat, Haryana, and a **Parent** tab shows the family's phone. A fog slider drives the backend's real vision model through `POST /v1/review`. The interface shows which buses are exposed, why BUS-2 is not, the agent's read-only investigation, and a human approval that produces a bilingual **preview**. Nothing is sent to anyone.

![Dense fog: S1 flagged, BUS-7 and BUS-9 exposed, BUS-2 not flagged](docs/screenshots/02-dense-fog.png)

## Run it

```sh
cd web
npm ci
npm run dev            # http://127.0.0.1:5173, SAMPLE mode
```

To run against the real backend, start it from the repository root and switch the top-bar toggle to **LIVE**:

```sh
python server.py       # http://127.0.0.1:8765 (CORS allows localhost:5173 and :4173)
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8765` | Backend base URL |
| `VITE_DEFAULT_MODE` | `sample` | Start in `sample` or `live` |

Copy `.env.example` to `.env.local` to change them. Never put AWS credentials in `VITE_*` variables; they ship to the browser.

## Data modes, stated plainly

- **LIVE** calls `/health`, `/v1/review`, `/v1/approve` and `/v1/timeline` exactly as in [`../contract.json`](../contract.json). If the backend is down the UI shows an error. It never falls back to sample data.
- **SAMPLE** replays outputs recorded from the real backend by [`scripts/record_fixtures.py`](scripts/record_fixtures.py). That script runs `dispatch.review` and `timeline.timeline` locally at a fixed density grid (fog in 0.05 steps, faults, partial cover, glare). Densities snap to the nearest recorded value and the UI says so. Approval bookkeeping (5-minute expiry, eligibility, conflicting delays) mirrors `dispatch.approve`. Re-run the script after the model changes.

## What is real and what is simulated

| Real | Simulated or fictitious |
| --- | --- |
| Classifier status, retention bands, tool trace, counterfactual and approval response, all from the backend (live or recorded) | The camera scene is the backend's synthetic road |
| DA3 depth map and reference frame returned by the backend | The school, stops, buses, timetable, drivers and children |
| Road geometry: real Sonipat streets from OSRM over OpenStreetMap | Bus positions follow a 4× simulated clock |
| Timeline phases from `/v1/timeline` | The map fog field is a visual of the slider input, not a measurement |

The fog slider is labelled **simulation input**; the badge beside it is **model output**. Status is never shown as "safe". UNKNOWN uses a hatched, dashed style, so it differs from RED without colour.

## Screens

Screenshots from the previous branding may remain until refreshed; the running application uses MargDrishti.

| | |
| --- | --- |
| ![Road view, clear](docs/screenshots/00-road-clear.png) | ![Road view, dense fog](docs/screenshots/01-road-fog.png) |
| Road view: camera ahead sees clearly | Fog thickens as the measured contrast falls |
| ![Corridor](docs/screenshots/03-corridor.png) | ![Evidence](docs/screenshots/05-evidence.png) |
| Corridor: five cameras, disagreement on S1, inspection priority | Measured exposure ablation and stress table |
| ![Investigation](docs/screenshots/04-investigation.png) | ![Approval](docs/screenshots/07-approval.png) |
| Agent trace with the depth-vs-uniform fit drawn to scale | Dispatcher approval, `delivery: preview-only` |
| ![Parent](docs/screenshots/08-parent.png) | ![Obstruction](docs/screenshots/09-obstruction.png) |
| Parent phone, Hindi/English, marked not delivered | Lens covered: no reading, approval disabled, warning held |

## Features

- **Road view (home, `#/`).** Three.js scene of the road ahead with the traveller's vehicle, traffic, streetlights and roadside landmarks. Fog thickness follows the backend's measured far-band contrast (`density = −ln(retention_far) / 280 m`), so the 3D view is driven by the model output, not the slider. A navigation-style marker floats over the camera stretch. Plain status words (Clear / Reduced / Poor / No reading), mode-specific tips, a school-bus card for drivers and parents, voice alerts at 500 m, 200 m and on entry (browser speech), EN/हिंदी, and a "Why?" sheet with the camera evidence. With no reading it says "Camera ahead can't see" and keeps the last measurement visible.

- **Command centre.** MapLibre map with routes (BUS-7 S2→S1, BUS-9 S3→S1, BUS-2 S4), animated buses, stops, school, CAM-01 with its view cone, the S1 incident highlight and a fog field. Without basemap tiles it draws a local survey grid; without WebGL it switches to an SVG schematic.
- **Camera intelligence.** Draggable reference/current comparison (keyboard accessible), DA3 depth view, near/middle/far retention, camera health, depth-pattern fit, frame age, planner and source.
- **Winter digital twin.** Native range control (0–1, step 0.05) and presets: clear, light, moderate, dense, sudden drop, obstruction, partial cover, blur, glare, stale feed, recovery.
- **Corridor intelligence (`POST /v1/corridor`).** Five simulated cameras over four roads. Each road gets a state the backend decides: cameras disagree, several alerting, one alerting, warning-then-blind, no usable evidence, or nothing flagged. A clear camera never outvotes an alerting one, and a gap is never shown as clear. An inspection-budget slider runs the backend's exact set-cover search and shows what one more slot would buy, counting each bus once. Segment states colour the map and a legend sits over it.
- **Measured evidence tab.** The repository's own evaluation files, not browser estimates: the paired exposure ablation (24 raw errors versus 8 after correction over 278 scored synthetic frames at seven camera gains), the perturbation stress table before and after, and both classifier confusion matrices, each labelled synthetic-only with the reproduction commands.
- **Temporal analysis.** Five recorded sequences on `/v1/timeline`, a retention chart with phase shading, playback, a scrubber, latch state, and a link to inspect any frame with `/v1/review`.
- **Explainable investigation.** `check_camera`, `test_haze`, `trace_routes` and `check_alternative` are shown in policy order, with tools that did not run marked. Every number comes from the trace.
- **Human in the loop.** The review drawer has evidence, affected departures with proposed times, a 5–30 minute delay choice and `POST /v1/approve`. It handles expiry, rejected and conflicting approvals, and lets you re-run the review. Approval is disabled for UNKNOWN or non-review actions.
- **Latched warning.** A camera fault never visually clears an earlier AMBER/RED decision. It is held until a usable frame reads GREEN.
- **Parent view.** Phone overlay or a standalone `#/parent` route, with fictitious children, scheduled and updated pickup, bus progress, EN/हिंदी, acknowledgement and history. "Listen" uses the browser's own speech synthesis (not Polly) where available. It is kept in sync across tabs with BroadcastChannel.
- **Guided demo.** 14 captioned steps, about 90 seconds, moving from the road view to the dispatcher, the parent phone and back to the bus driver. Keyboard control (← → space), pauses for the human approval click, replay and exit.

## AWS

- **Amplify Hosting:** the root `amplify.yml` (monorepo, app root `web`, Node 22) builds `web/` and serves `dist/`. Routing is hash-based, so no rewrite rules are needed.
- **API Gateway / Lambda / DynamoDB / S3 / Polly / Bedrock / CloudWatch / X-Ray** belong to the backend — see [`../ARCHITECTURE.md`](../ARCHITECTURE.md) for what each one does and how it was verified, and [`../AWS.md`](../AWS.md) for the runbook. The deployed API uses IAM authorization, so a public browser app needs an authenticated proxy before it can call it. Until then, the hosted frontend runs in SAMPLE mode, and LIVE is for a local or proxied backend. No cloud integration is claimed for the browser.

## Tests

```sh
npm run typecheck
PW_CHANNEL=chrome npm run test:e2e   # or: npx playwright install chromium && npm run test:e2e
```

Playwright runs the road view, the full fog → review → approval → parent flow, corridor conflict and inspection priority, the measured-evidence figures, obstruction handling, timeline phases and the Hindi parent route at 1440, 1280, 768 and 375 px (56 tests). `node scripts/shot.mjs <url> <out.png> <w> <h>` takes ad-hoc screenshots. After `npm run build`, run `node scripts/record_screenshots.mjs` to refresh the eleven committed documentation screenshots.

## Structure

```
src/api/        types.ts (contract), live.ts (fetch + validation), sample.ts (recorded replay), hooks.ts (TanStack Query)
src/components/ CorridorPanel.tsx, ResearchPanel.tsx — corridor intelligence and measured evidence
src/data/       network.ts (segments, stops, buses, timetable), encoded.ts (OSRM polylines)
src/state/      store.ts (Zustand)
src/components/ MapView, CameraPanel, InvestigationPanel, TimelinePanel, ReviewDrawer, FleetPanel, TwinDock, TopBar
src/parent/     ParentApp.tsx
src/road/       RoadScene.ts (Three.js scene), RoadView.tsx (HUD, modes, voice), advice.ts (EN/HI wording)
src/demo/       DemoController.tsx
public/sample/  recorded backend outputs
```

## Credits and licences

- [React](https://react.dev) (MIT), [Vite](https://vite.dev) (MIT), [TypeScript](https://www.typescriptlang.org) (Apache-2.0), [Tailwind CSS](https://tailwindcss.com) (MIT), [Motion](https://motion.dev) (MIT), [Zustand](https://github.com/pmndrs/zustand) (MIT), [TanStack Query](https://tanstack.com/query) (MIT), [Lucide](https://lucide.dev) (ISC), [Recharts](https://recharts.org) (MIT), [clsx](https://github.com/lukeed/clsx) (MIT), [Playwright](https://playwright.dev) (Apache-2.0), [three.js](https://threejs.org) (MIT).
- [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause). Basemap tiles from [OpenFreeMap](https://openfreemap.org) using OpenMapTiles data, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
- Road geometry from the [OSRM](https://project-osrm.org) demo server over OpenStreetMap data (ODbL), fetched 20 Dec 2026 and bundled in `src/data/encoded.ts`.
- Fonts: [Inter](https://rsms.me/inter/) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (SIL OFL 1.1) via Fontsource.
- The MargDrishti icon and Arctic_FROGs visual identity were created for this project; the name has not been trademark-cleared.
- **AI assistance:** this frontend was written with Claude (Anthropic). The backend credits OpenAI Codex and ChatGPT in the root README.
