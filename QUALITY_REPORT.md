# MargDrishti — quality report

Independent pre-submission check by team Arctic_FROGs, 20 December 2026.
Every result below was produced by running the named command; nothing is
reported that was not executed.

## 1. Tested commit

Base: `main` at `28379b87078e34c4624dc354e229b7233274c012`, reviewed on the
`final-quality-review` branch. Fixes made during the review are listed in
section 11.

Environment: Linux, Python 3.13, Node 22.23, Google Chrome for Testing 158
(headless, SwiftShader WebGL), AWS SAM CLI 1.175.0.

## 2. Backend

| Command | Result |
| --- | --- |
| `python -m pip install -r requirements.txt` | installed |
| `python -m unittest -v` | **21 tests, OK** |
| `python export_live.py` | completed; the regenerated `MargDrishti.html` differed from the committed file by one floating-point value, so the committed file was kept |
| `python -m unittest test_bundle` | **1 test, OK** against the committed bundle |

## 3. Frontend

| Command | Result |
| --- | --- |
| `npm ci` | installed, 0 vulnerabilities |
| `npm run typecheck` | clean |
| `npm run build` | built |
| `PW_CHANNEL=chrome npm run test:e2e` | **56 of 56 passed** across four viewports (see section 11 for the one locator fixed) |

## 4. AWS

| Command | Result |
| --- | --- |
| `python package_lambda.py` | package built |
| `python aws_check.py` | **PASS**: review, conditional approval, private audio stub, retry, conflict, covered lens |
| `sam validate --region us-east-1` | valid SAM template |
| `sam validate --lint --region us-east-1` | valid SAM template |
| `sam build` | **Build Succeeded** |

Captured output: [`web/docs/aws_verification.txt`](web/docs/aws_verification.txt).

## 5. Browser and resolutions

Chrome (headless). Each size was loaded in a fresh browser context, then checked
for console errors, uncaught exceptions, horizontal overflow and page refresh.

| Resolution | Road view | Dispatcher | Console errors | Overflow | Refresh |
| --- | --- | --- | --- | --- | --- |
| 1920 × 1080 | ok | ok | 0 | none | ok |
| 1366 × 768 | ok | ok | 0 | none | ok |
| 1280 × 800 | ok | ok | 0 | none | ok |
| 768 × 1024 | ok | ok | 0 | none | ok |
| 390 × 844 | ok | ok | 0 | none | ok |

The Playwright suite separately covers 1440 × 900, 1280 × 800, 768 × 1024 and
375 × 812 (touch). Firefox and Safari were not tested.

Map tiles from `tiles.openfreemap.org` were blocked in the test environment;
the app showed its offline survey-grid basemap with routes from bundled
OpenStreetMap geometry, as designed. On a normal connection the tiled basemap
loads.

## 6. Verified user journeys

Automated (Playwright suite and a separate fresh-session script):

- Road view opens on a plain-language headline; dense fog produces a warning;
  a blocked camera says it cannot see and never reports clear; the Why? sheet
  explains the evidence; walk mode and Hindi work.
- Dispatcher: BUS-7 and BUS-9 are flagged through S1; BUS-2 bypasses S1 via S4
  and is not described as safe.
- Corridor: S1 shows cameras disagreeing, S4 shows no usable evidence and is
  never called clear; a second inspection slot covers one more bus; agreeing
  cameras change the segment state.
- Approval: a 10-minute delay produces a preview-only English and Hindi parent
  message; the standalone parent route renders in Hindi.
- Camera obstruction abstains, disables approval and keeps the earlier warning
  latched.
- Timeline shows the backend's phases for the contract example.
- Evidence panel reports the exposure ablation from the repository files.
- Guided demo: all 14 steps advanced with no console errors.
- LIVE mode with no backend: shows "Backend unreachable", substitutes no sample
  data, hides approval, and switching back to SAMPLE recovers without a reload.

## 7. Numerical claims checked

From `exposure_results.json` (7 camera gains): 287 frames, 9 withheld,
278 scored, 24 errors before compensation, 8 after, a 66.7 % relative
reduction. All match the documentation.

From `camera_eval.json`: 202 of 204 held-out synthetic frames correct
(confusion matrix 48 / 70 / 84 on the diagonal, two AMBER frames labelled RED),
612 training frames. Matches the README.

All of these are synthetic simulator results. They are not real-fog accuracy,
not visibility in metres and not a road-safety validation.

## 8. AWS and deployment status

| Status | Components |
| --- | --- |
| Implemented and tested | Lambda handler, Lambda Powertools JSON logs, CloudWatch EMF metrics, SAM template, deployment package |
| Locally emulated (Moto) | DynamoDB, S3 |
| Configured, not exercised | API Gateway IAM authorizer, X-Ray tracing, log retention, IAM policies, Polly (stubbed), Amplify Hosting spec |
| Optional | Bedrock Converse planner (off unless `ModelId` is set) |
| Deployed | **None** |

No public frontend URL exists at the time of this report. The Amplify build
spec was corrected during this review (section 11) but has not been run on
Amplify. Architecture and diagram: [ARCHITECTURE.md](ARCHITECTURE.md).

## 9. Known limitations

- No live AWS deployment; cloud behaviour is shown by local emulation only.
- Validation is synthetic: one simulated road scene, simulated buses, stops and
  school. No real camera footage or live traffic.
- The depth map is precomputed for the demo scene.
- The 3D road view needs hardware WebGL for smooth frame rates; under software
  rendering it runs at about one frame per second.
- In the dispatcher's default clear state the corridor overlay still shows the
  recorded multi-camera scenario (S1 flagged). This is intentional but can read
  as inconsistent at first glance.
- Not tested in Firefox or Safari.

## 10. Reproducing these checks

```sh
python -m pip install -r requirements.txt
python -m unittest -v
python export_live.py && python -m unittest test_bundle
python package_lambda.py && python aws_check.py
sam validate --lint --region us-east-1 && sam build

cd web
npm ci && npm run typecheck && npm run build
PW_CHANNEL=chrome npm run test:e2e
```

`git checkout -- MargDrishti.html` after `export_live.py` restores the
committed bundle.

## 11. Changes made in this review

- **Dispatcher: failed review no longer shows an endless loading shimmer.** In
  LIVE mode with the backend down, the Current decision card now states
  UNKNOWN, "No decision", and that nothing can be approved.
- **Amplify build spec moved to the repository root.** The monorepo format
  (`applications` with `appRoot: web`) is only read from the root; inside
  `web/` it would have been ignored. Node 22 is now pinned because Vite 8
  requires Node 20.19 or later.
- **Corridor test locator made exact.** `getByText("Cameras disagree")` also
  matched the helper sentence "two cameras disagreeing" and failed under strict
  mode at 1280 px. It now asserts the S1 badge exactly; the assertion is
  stricter, not weaker.
- **ARCHITECTURE.md:** added a Mermaid diagram of the request, approval,
  storage, preview and observability path, and a five-way status table.
