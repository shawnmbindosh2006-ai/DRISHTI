# MargDrishti — recording handoff for Surya

Freeze functionality, pull latest main and record clean original footage. Do not edit the speed, add music or add your own narration. Shawn will align clips to his voice-over. Keep the simulated-data label and LIVE/SAMPLE status readable. The road network, vehicles and camera scene are simulated; LIVE means local backend inference, not AWS cloud.

## Start
- `git pull --ff-only origin main`
- Root: `python server.py` (install requirements if needed).
- Web: `npm ci`, `npm run dev`; open localhost:5173. Switch to LIVE; verify health and actual responses.
- Use 1920x1080 (or 2560x1440), 16:9, 30/60fps, browser full screen. Avoid notifications, personal details, credentials. Record separate MP4 clips, leave 3–5 seconds before and after each action. Stop/restart between clips. Capture one uninterrupted guided demo as backup.

| Raw clip | Target in final (approximate, re-time to narration) | Record |
| --- | --- | --- |
| 01_road.mp4 (20–30s) | 0:30–0:43 | Home road clear, car/bus view, slowly ramp fog via controls; wait for Thick fog ahead. Show spoken warning UI (capture system audio separately if useful). |
| 02_depth.mp4 (35–45s) | 0:43–1:03 | Dispatcher dense fog, camera compare slider, DA3 depth image, near/mid/far bars; open Investigation and pause on depth vs uniform fit; show dim-light correction if available. |
| 03_agent_routes.mp4 (25–35s) | 1:03–1:17 | Switch Investigation, show check_camera, test_haze, trace_routes, check_alternative. Show BUS-7 and BUS-9 exposed, BUS-2 bypass not flagged for S1. |
| 04_corridor.mp4 (35–45s) | 1:17–1:30 | Corridor tab: show S1 disagreement, S2 warning then blind, S4 stale; change inspection budget 1 to 2, S1 covers 3 stop visits, S1+S4 covers 4. Compare agreeing camera checkbox; keep panels readable. |
| 05_approval_parent.mp4 (30–40s) | 1:30–1:42 | Camera tab: Review 2 departures, choose 10m, approve preview; parent overlay, English/Hindi, NOT DELIVERED. Show browser speech only if enabled. |
| 06_fault_timeline.mp4 (25–35s) | 1:42–1:53 | Reset, dense fog then Camera obstruction, held previous warning and approval disabled. Timeline tab: Contract example, scrub FIRST SIGNAL -> SUSTAINED -> VERIFY CAMERA -> RECOVERING. |
| 07_evidence.mp4 (25–35s) | 1:53–2:05 | Evidence tab hold on 24 -> 8 errors, 278 scored synthetic frames, 9 abstentions if shown; confusion matrix and stress tests. Do not imply real-weather accuracy. |
| 08_aws_proof.mp4 (30–60s) | 2:05–2:41 | Film terminal performing python package_lambda.py, python aws_check.py, sam validate --lint --region us-east-1, sam build. Capture outputs, Powertools JSON/EMF metrics, PASS, build success. If already authorized and deployed, separately record sanitized live proof; never expose keys. X-Ray/IAM/Amplify/Bedrock/Polly are configuration/integration, not live unless verified. Label Moto and speech stub. |
| 09_end.mp4 (10–15s) | 2:41–2:54 | Clean hero road/map view with MargDrishti name and team. |

Send original clips, no compressed WhatsApp exports. If available use Drive or direct upload. Note approximate raw timestamps of key actions and data mode. Record a small buffer for every control. If LIVE fails, use SAMPLE openly and send error details. Keep all data and messages fictitious. Do not change infrastructure or spend cloud credits just to film without authorized budget.

## Technical pitch adjustments
- The road demo uses precomputed DA3 relative depth and a separately trained camera-specific classifier. It does not estimate validated metres or safety.
- The local planner is bounded and read-only; optional Bedrock Converse is implemented but not invoked live in current evidence.
- In corridor mode BUS-2 can need inspection due to stale S4, although it bypasses the original S1 incident. Do not label it safe.
- AWS SAM template defines API Gateway, Lambda, DynamoDB, S3, IAM, optional Bedrock, Polly, CloudWatch and X-Ray. Amplify build config exists. AWS handler was exercised with Moto DynamoDB/S3 and stubbed speech; no deployed resources verified.
- Exact video limit: under three minutes; use narrator audio as the edit timeline and speed up idle transitions, not scientific measurements.
