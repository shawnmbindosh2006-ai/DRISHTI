# MargDrishti · Arctic_FROGs
**Intelligence for the road ahead.** Spatial road intelligence for low-visibility mobility · WeMakeDevs × AWS Winter Hacks 2026

[![Test and build](https://github.com/shawnmbindosh2006-ai/DRISHTI/actions/workflows/check.yml/badge.svg)](https://github.com/shawnmbindosh2006-ai/DRISHTI/actions) · [Browser demo](MargDrishti.html) · [Transport handoff](HANDOFF.md) · [AWS runbook](AWS.md) · [Model notes](VISION.md) · [Final sprint](SPRINT.md)

At 6 am two of three school buses share a stretch of road. The far landmarks fade. Which departures need review? MargDrishti checks a fixed camera, identifies the exposed routes and lets the dispatcher preview a delay in English and Hindi.

[Video recording handoff](VIDEO_HANDOFF.md)

## Interactive transport command centre

The React application includes a 3D road view, dispatcher map, evidence inspector, timeline, bilingual parent preview and guided demo. From the repository root:

```sh
cd web
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Select Dispatcher to switch between SAMPLE (recorded model outputs) and LIVE (start `python server.py` in another terminal from the repository root). See the [frontend runbook](web/README.md).

## Try the offline model in one minute
Download **MargDrishti.html** using GitHub's Download raw file button and open it in a browser. The self-contained page renders fog, measures gradients and runs the trained network on your device. No account, server or network is required. The clear frame, DA3 depth map, feature masks and eleven comparison templates are precomputed.

1. Compare **Fog** at 85% with **Clear reference**. The near band retains about 61% of its edge contrast, the far band about 8%.
2. Open **DA3 depth map** to see the precomputed relative depth that drives the simulation.
3. Inspect the tool trace. The system compares depth-dependent attenuation with uniform contrast loss. BUS-7 and BUS-9 use S1. BUS-2 avoids it.
4. Approve a 15-minute preview. No external messages are sent.
5. Select **Partial cover**, **Lens covered** or **Stale**. The review stops at UNKNOWN and the approval control is disabled.

## Run fresh inference
Python 3.12 is recommended. The committed NumPy classifier needs no GPU or model downloads.

```sh
python -m pip install -r requirements.txt
python server.py
```

Open http://127.0.0.1:8765. The server computes the features and classification on every request. The HTTP lab uses synthetic images and an in-memory incident store. The [contract](contract.json) includes an example request, tool trace and response. To run checks use `python -m unittest -v`. Rebuild the on-device lab with `python export_live.py`. For a separate 88-scenario replay, run `python export_demo.py` and open runs/replay.html.

## Does the signal persist?
POST /v1/timeline with {"frames":[0.1,0.65,0.85,"blocked",0.1,0.1,0.1]}. The first warning appears immediately. Two successive elevated samples mark sustained degradation. Missing evidence interrupts the streak but cannot erase a latched warning. Three consecutive low-attenuation frames reset the diagnostic marker. These are unvalidated demo settings. The timeline never authorizes dispatch.

## How the decision works

| Stage | Actual implementation |
| --- | --- |
| Camera calibration | Depth Anything 3 Small, quantized ONNX on CPU. The demo pairs a synthetic road with a [precomputed DA3 depth map](da3.png). |
| Fog synthesis | Atmospheric transmission falls exponentially with depth. The slider controls the renderer. The classifier receives only image-derived measurements. |
| Camera-specific training | PyTorch learns three attenuation classes from near, middle and far gradient retention. Each camera can have its own lightweight head. |
| Evidence review | A bounded planner checks camera health, compares two explanations, traces routes and simulates a weaker fog scenario. The local policy works without a language model. The optional Bedrock Converse agent can select read-only tools. |
| Human approval | Only an unexpired, affected incident allows a delay preview. Conflicting retries are rejected. The agent has no approval tool. |
| AWS implementation | SAM defines IAM-authorized API Gateway, Lambda, DynamoDB and private S3 audio storage. AWS Lambda Powertools emits structured logs and CloudWatch metrics. Polly generates Hindi audio in the cloud path. Bedrock is optional. |

## Evidence and limits

The [camera-specific evaluation](camera_eval.json) scored **202 of 204** synthetic frames, with two amber cases labelled red. Training used 612 frames. Test images use different noise and light samples on the same synthetic scene. The [separate procedural baseline](evaluation.json) changes scene seeds. Neither measures real fog accuracy. The models predict simulator bins, not metres, road safety or the time fog will clear.

The working demonstration uses simulated routes, gradient bands rather than identified physical signs, and a precomputed depth map. Real aligned image pairs can be tested with the [camera CLI](VISION.md). The cloud stack is build-tested with emulated services. No live AWS deployment, live school traffic, SMS or automatic dispatch is claimed.

## Reproducibility and credits
- [DA3 inference run](https://github.com/shawnmbindosh2006-ai/DRISHTI/actions/runs/50585476285) produced the depth preview from the project's own synthetic road. The screenshot, demo and depth map are available as workflow artifacts.
- [Depth Anything 3 Small](https://huggingface.co/depth-anything/DA3-SMALL), ByteDance and contributors, Apache 2.0. [Quantized ONNX conversion](https://huggingface.co/ohaiibuzzle/DA3-ONNX) by ohaiibuzzle, Apache 2.0. Model weights are downloaded separately.
- Research inspiration — [Clear2Fog](https://arxiv.org/abs/2605.12608) and [Hybrid Contrast-Aware Fog Detection](https://diglib.eg.org/items/ed91e29c-e637-4311-8f65-3b7ea278f6cb). Our implementation uses gradient projection and a small MLP. We did not reproduce either full research system.
- Libraries and tools — NumPy, Pillow, PyTorch, ONNX Runtime, AWS SAM, Boto3, AWS Lambda Powertools, Moto and Playwright. See [attribution](CREDITS.md).
- AI coding and research assistance to date — OpenAI Codex and ChatGPT; Anthropic Claude for frontend development.




## One more inspection slot
[Corridor example](corridor.json) for POST /v1/corridor combines conflicting cameras on S1, a failed lens after a sustained warning on S2, and a stale report on S4. One inspection covers three scheduled stop visits. A second inspection adds one more. An exact set coverage search avoids double-counting a bus that crosses several segments. [Integration details and limitations](HANDOFF.md).

## Dim-light experiment
Set the slider to 40% and select Dim light. The trace shows the estimated exposure correction while the three bars retain measured contrast. [Paired evaluation and limitations](VISION.md) compare 287 synthetic frames with and without compensation.
