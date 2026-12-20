# Recording the demo clips

`scripts/record_clips.mjs` drives the production build with Playwright and
assembles 1920×1080, 30 fps, silent H.264 clips with ffmpeg. Each clip pads
3 s before the first action and 4 s after the last, and the run writes a
`manifest.json` with a timestamp for every on-screen beat.

```sh
cd web
npm install
npm run build
npx vite preview --port 4173      # terminal 1

node scripts/record_clips.mjs ../clips          # terminal 2, all clips
CLIPS=01_road,02_depth node scripts/record_clips.mjs ../clips   # just these
BASE_URL=http://127.0.0.1:5173 node scripts/record_clips.mjs    # against the dev server
```

Needs `ffmpeg` and `ffprobe` on PATH, plus Chrome (the script uses
`channel: "chrome"`).

## Run it on a machine with a real GPU

Capture speed is the limit, not the script. On the cloud sandbox used to build
this, software rendering gave:

| View | Capture rate |
| --- | --- |
| Dispatcher and panels (2D) | ~18 fps — good |
| Road view (Three.js 3D) | ~0.7 fps — unusable |

So `03_agent`, `04_corridor`, `05_approval`, `06_uncertainty` and `07_evidence`
were recorded there and are included. **`01_road`, `02_depth` and
`09_guided_demo` must be recorded on a machine with hardware acceleration**,
which is any normal laptop. The script already contains their full scripted
sequences; just run it.

On a GPU machine, drop `--use-gl=swiftshader` from the launch args in the
script for the smoothest 3D capture.

## Clips

| File | Shows |
| --- | --- |
| `01_road` | Clear road → dense fog → bus driver → walking mode |
| `02_depth` | Why? sheet, DA3 depth map, reference vs current |
| `03_agent` | Four read-only tools, retention curve, depth-vs-uniform fit |
| `04_corridor` | Five cameras, CAM-01 vs CAM-02 disagreement, inspection budget |
| `05_approval` | Review drawer, human approval, English then Hindi preview |
| `06_uncertainty` | Lens covered → no reading, warning held, timeline phases |
| `07_evidence` | 278 frames, 24 → 8 errors, stress table, confusion matrices |
| `09_guided_demo` | All 14 guided steps end to end, pausing for the approval click |

`08_aws` is not scripted here: it needs a live stack on screen. Record it by
hand after `sam deploy`, showing the CloudFormation stack, a Lambda invocation,
the DynamoDB item, the S3 preview object and the CloudWatch log group. Blur or
crop the account id.

## The AWS verification clip

`08_aws_proof` films a terminal page rather than a live console, because nothing is deployed.
`web/docs/aws_verification.txt` holds the real captured output of `package_lambda.py`,
`sam validate --lint`, `aws_check.py`, `sam build` and `python -m unittest`.
`python scripts/make_aws_term.py` renders that log into `public/_awsterm.html`, type-animated and
large enough to read at 1080p, carrying a `LOCAL EMULATION · NO CLOUD RESOURCES` tag. The HTML is
gitignored; the log is the artifact worth keeping. Rerun the commands, refresh the log, regenerate.

## Manifest

Every run writes `manifest.json` beside the clips and merges into any manifest already there, so
recording one clip does not erase the others. `docs/RECORDING_MANIFEST.md` is the written version:
durations, per-clip timestamps, AWS services shown, suggested cuts, and the claims the edit must not drop.
