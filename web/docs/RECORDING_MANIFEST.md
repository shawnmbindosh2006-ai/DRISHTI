# MargDrishti — recording manifest

Team Arctic_FROGs · recorded 20 Dec 2026 from the production build (`npm run build` → `vite preview`).
**1920×1080 · 30 fps · H.264 · no audio.** Each clip pads roughly 3 s before the first action and 4 s after the last,
so there is room to trim. Timestamps below are seconds from the start of the raw clip.

Every application clip ran in **LIVE** mode: the browser called `server.py` on `127.0.0.1:8765`, so each status,
retention value, agent trace and corridor verdict on screen is real inference computed during the take — not a
replayed fixture. The road network, school, buses, stops and camera scene stay simulated and are labelled so on screen.

| Clip | Duration | Mode | Content |
| --- | --- | --- | --- |
| `01_road.mp4` | — | — | **not recorded — see Gaps** |
| `02_depth.mp4` | 41.9 s | LIVE | Spatial AI: reference vs fog, DA3 depth, attenuation bands, depth-vs-uniform fit |
| `03_agent_routes.mp4` | 27.8 s | LIVE | Agentic investigation and route exposure |
| `04_corridor.mp4` | 44.3 s | LIVE | Corridor intelligence: conflict, failure, stale evidence, inspection optimiser |
| `05_approval_parent.mp4` | 35.7 s | LIVE | Human approval and bilingual parent preview |
| `06_fault_timeline.mp4` | 42.2 s | LIVE | Responsible AI: camera fault and temporal analysis |
| `07_evidence.mp4` | 30.9 s | LIVE | Scientific validation: measured synthetic benchmark |
| `08_aws_proof.mp4` | 41.2 s | EMULATION | AWS verification, local emulation: SAM build, Lambda handler, Powertools logs and EMF metrics |
| `09_end.mp4` | 16.2 s | LIVE | Hero view: network, cameras and team |

All clips: 1920×1080, 30 fps, no audio, no console errors during capture.

---

## `02_depth.mp4`

*Spatial AI: reference vs fog, DA3 depth, attenuation bands, depth-vs-uniform fit*

**41.9 s** · 1920×1080 · 30 fps · source frames captured at 15.7 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | dense fog, camera tab, reference vs current |
| 13 s | comparison slider swept across the frame |
| 15.5 s | Depth Anything 3 relative depth map |
| 24.1 s | near 61%, middle 29%, far 8% retention bands |
| 31.7 s | depth-vs-uniform fit: 0.034 against 0.384 |

**Suggested cut:** hold on the depth map and the 61/29/8 retention bands; push in on the fit bars

## `03_agent_routes.mp4`

*Agentic investigation and route exposure*

**27.8 s** · 1920×1080 · 30 fps · source frames captured at 15.6 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | four read-only tools in policy order |
| 8.1 s | raw check_camera output from the live backend |
| 13.5 s | trace_routes: BUS-7 and BUS-9 on S1, BUS-2 not on S1 |
| 18.6 s | counterfactual at half the fitted density |

**Suggested cut:** the four tool cards, then freeze on trace_routes naming BUS-7 and BUS-9

## `04_corridor.mp4`

*Corridor intelligence: conflict, failure, stale evidence, inspection optimiser*

**44.3 s** · 1920×1080 · 30 fps · source frames captured at 16 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | five cameras, four roads, three flagged |
| 8.2 s | S1 conflict: CAM-01 poor and sustained, CAM-02 clear |
| 14.6 s | S2 warning then blind, S4 stale evidence |
| 21.7 s | budget 1: inspect S1, 2 buses, 3 pickups cleared |
| 26.7 s | budget 2: S1 and S4, 3 buses, 4 pickups cleared |
| 34.1 s | CAM-02 agrees: conflict becomes several cameras alerting |

**Suggested cut:** the S1 conflict card, then the budget 1 → 2 plan comparison

## `05_approval_parent.mp4`

*Human approval and bilingual parent preview*

**35.7 s** · 1920×1080 · 30 fps · source frames captured at 14.7 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | two departures flagged for review |
| 6.6 s | incident drawer: evidence, affected buses, pickup times |
| 12.7 s | dispatcher selects a 10-minute delay |
| 16.2 s | approved: preview-only, nothing sent |
| 21.4 s | parent phone, English |
| 25.5 s | parent phone, Hindi, marked not delivered |

> The 10-minute hold is the simulator clock, not 10 minutes of wall time.

**Suggested cut:** the approve click, then cut straight to the Hindi parent message

## `06_fault_timeline.mp4`

*Responsible AI: camera fault and temporal analysis*

**42.2 s** · 1920×1080 · 30 fps · source frames captured at 15.9 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | dense fog, poor visibility, review requested |
| 8 s | lens covered: no reading, not a clear road |
| 13 s | earlier warning held, approval disabled |
| 21.7 s | contract example sequence loaded |
| 24.4 s | first signal |
| 27 s | sustained |
| 29.7 s | verify camera, evidence gap |
| 32.3 s | recovering, warning still latched |
| 35 s | monitor, warning cleared |

**Suggested cut:** 'No reading' next to 'Warning held', then the phase scrub

## `07_evidence.mp4`

*Scientific validation: measured synthetic benchmark*

**30.9 s** · 1920×1080 · 30 fps · source frames captured at 16.7 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | 278 scored frames, 24 raw errors, 8 after correction (66.7% fewer) |
| 9.4 s | errors at each camera gain, raw against corrected |
| 15.2 s | camera perturbation stress table |
| 20.7 s | confusion matrices and the synthetic-only limitation |

**Suggested cut:** hold on 278 scored / 24 raw / 8 adjusted, then the stress table

## `08_aws_proof.mp4`

*AWS verification, local emulation: SAM build, Lambda handler, Powertools logs and EMF metrics*

**41.2 s** · 1920×1080 · 30 fps · source frames captured at 21.4 fps · no console errors

**AWS demonstrated:** SAM CLI (`validate --lint`, `build`) · Lambda handler · AWS Lambda Powertools JSON logs · CloudWatch EMF metrics (namespace `MargDrishti`) · DynamoDB and S3 exercised through Moto · Polly stubbed. **Local emulation — nothing deployed.**

| Time | On screen |
| --- | --- |
| 3 s | sam validate --lint: valid SAM template |
| 12 s | aws_check.py: Powertools JSON logs and CloudWatch EMF metrics |
| 23 s | PASS: review, conditional approval, private audio, retry, conflict, covered lens |
| 29 s | sam build succeeded; 21 backend tests OK |

> A type-animated replay of real captured output (`web/docs/aws_verification.txt`), rendered large enough to read at 1080p. Regenerate with `python scripts/make_aws_term.py`.

**Suggested cut:** the PASS line, the EMF metric blocks, and Build Succeeded

## `09_end.mp4`

*Hero view: network, cameras and team*

**16.2 s** · 1920×1080 · 30 fps · source frames captured at 18.4 fps · no console errors

| Time | On screen |
| --- | --- |
| 3 s | MargDrishti, Arctic_FROGs, full corridor on the map |

**Suggested cut:** the hero map under the closing line

---

## Gaps

**`01_road.mp4` — not recorded here.** The Three.js road view captures at about 0.7 fps under software rendering in
this sandbox; the 2D panels manage 15–21 fps. A 0.7 fps clip of the best-looking feature in the product would be
worse than no clip. The sequence is already written. On any laptop with a GPU:

```bash
cd web && npm run build
npx vite preview --port 4173 &
CLIPS=01_road node scripts/record_clips.mjs ../video_recordings
```

That also applies to a full-length guided-demo backup take, since the guided demo opens on the road view.

## Lines to keep in the edit

- **Nothing is deployed to AWS.** `08_aws_proof` carries a `LOCAL EMULATION · NO CLOUD RESOURCES` tag and a footnote;
  do not crop either out, and do not narrate it as a live deployment.
- Accuracy figures come from synthetic simulator bins. They are not metres of visibility and not road-safety validation.
- BUS-2 bypasses the S1 incident but can still need inspection because S4 is stale. It is never described as safe.
- The parent message is a preview. The words *preview-only* and *nothing was sent to parents* are on screen; keep them legible.
- Bedrock is implemented but was not invoked: the planner field reads `local-policy` in every clip.

## Reproducing

```bash
python server.py                      # terminal 1, LIVE backend on :8765
cd web && npm run build && npx vite preview --port 4173   # terminal 2
node scripts/record_clips.mjs ../video_recordings         # all clips, or CLIPS=04_corridor for one
```

`web/.env.local` must contain `VITE_API_URL=http://127.0.0.1:8765` and `VITE_DEFAULT_MODE=live` at build time; it is
gitignored and must stay that way, so the committed default remains SAMPLE.

## Checksums

- `02_depth.mp4` — `525a9c9f1f4e67068db9fe4c7cb82bfb…`
- `03_agent_routes.mp4` — `5b19382e4caa0fe7857511931a5c6fdf…`
- `04_corridor.mp4` — `b7df7fd23f57594dcc99b0edb34fc14b…`
- `05_approval_parent.mp4` — `fd20fe950fc8b10c758c348ce570e07f…`
- `06_fault_timeline.mp4` — `2c739355165f33821a77ac7de85ec27b…`
- `07_evidence.mp4` — `99c4c9c21617f74bf0a9c3d799a88b12…`
- `08_aws_proof.mp4` — `499efd84b996aa4a3b5956d535589c8a…`
- `09_end.mp4` — `d5a3ad13ae39a9c2928dd579e21872c5…`
