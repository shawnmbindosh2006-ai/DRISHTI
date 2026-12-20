# web/ progress · frontend-transport

Updated 20 Dec 2026, ~12:30 IST.

## Done
- [x] Vite + React 19 + TypeScript + Tailwind v4 workspace; Arctic design tokens; original logo
- [x] Typed API adapter (`src/api/live.ts`) with response validation, AbortSignal cancellation and error states
- [x] SAMPLE service replaying outputs recorded from the real backend (`scripts/record_fixtures.py`)
- [x] MapLibre command centre: OSRM road geometry, routes, animated buses, stops, school, CAM-01 cone, S1 highlight, fog heatmap; offline grid and SVG fallbacks
- [x] Camera panel: comparison slider, DA3 depth, retention bars, evidence quality
- [x] Digital twin dock: density slider + 11 presets including camera faults
- [x] Investigation panel from the actual trace, plus counterfactual and recommended action
- [x] Timeline panel on `/v1/timeline` with phases, gaps, playback, scrubber, inspect-frame
- [x] Review drawer → `/v1/approve`, expiry countdown, conflict/expired handling, preview-only messaging
- [x] Latched warning: a camera fault never clears an earlier AMBER/RED
- [x] Parent view (overlay + `#/parent`), EN/HI, browser speech, ack, history, BroadcastChannel sync
- [x] Guided 14-step demo with human approval gate, replay
- [x] Responsive 1440/1280/768/375; Playwright suite (24 passing)
- [x] Amplify build config (`amplify.yml`)

- [x] Road view for travellers (3D, four modes, voice, Hindi, Why? sheet) as the home screen
- [x] Plain-language statuses across the app; technical details behind toggles; 4 main presets
- [x] Guided demo spans road → dispatcher → parent → bus driver; 40 Playwright tests passing

## Next
1. Push branch (blocked: GitHub not linked for the Claude session at time of writing).
2. Deploy `web/` to Amplify Hosting and add the URL to the root README.
3. If the backend team adds an authenticated proxy for the IAM API, point `VITE_API_URL` at it and verify LIVE mode end to end.
4. Optional: light theme; Polly audio playback if the backend exposes the signed audio URL in an approval response.
