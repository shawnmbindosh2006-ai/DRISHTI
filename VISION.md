# Vision lab

Use Python with NumPy and Pillow. The included model runs without PyTorch. To retrain install PyTorch and run `python train.py`. Use `python -m unittest -v` for regression tests.

The baseline has a known procedural depth map. Light transmission varies as exp(−3.2 × density × relative depth). Training randomizes airlight, noise and exposure. Project observed gradients onto clear reference gradients and take median retention in three textured depth bands. A 3–12–3 tanh network classifies these three features. It never receives the slider value. Invalid frames abstain before inference.

Density labels below 0.24, below 0.60 and above are engineering bins for the simulator. The test split varies the road generator seed but shares geometry and the atmospheric model. See evaluation.json. These numbers do not measure accuracy in real weather. Rain, headlights, shifts and changing shadows may fool this prototype. GREEN just means low attenuation in the test. No result establishes safe passage.

## Bring a fixed camera
Use a separate environment with [official DA3 installation](https://github.com/ByteDance-Seed/Depth-Anything-3). The first run requires network access to the Apache 2.0 DA3-SMALL checkpoint. Keep private inputs under data/.

```sh
python depth.py data/clear.jpg
python train.py --camera data/clear.jpg runs/depth.npy
python inspect_camera.py data/clear.jpg runs/depth.npy --density 0.8 --camera-model
python inspect_camera.py data/clear.jpg runs/depth.npy --frame data/later.jpg --camera-model
```

Use aligned images at matched field of view. Only the classifier head is retrained. Camera mode evaluates different synthetic perturbations of the same reference. Test against independently labelled captures from other days before making field claims. Do not publish faces, plates, raw frames or child data.

### Small CPU checkpoint
Install onnxruntime and run `python edge_depth.py data/clear.jpg` instead of depth.py. The script checks the 37 MB ONNX file against its published SHA-256 before inference. It writes runs/depth.npy and a grayscale preview. No photographs are uploaded. [ONNX conversion by ohaiibuzzle](https://huggingface.co/ohaiibuzzle/DA3-ONNX) · Apache 2.0 · Depth Anything 3 © 2025 ByteDance Ltd. and/or its affiliates. The workflow runs on a generated road to verify inference and tensor shape. Accuracy on real cameras is unknown.

## Rebuild the exact demo
The committed da3.png came from the depth job of GitHub Actions run 50585476285. It is an 8-bit per-scene visualization clipped at the 2nd and 98th percentiles, used as the relative-depth input to the demo. The original ONNX float array is preferred for a new camera.

Run `python edge_depth.py --fixture` to reproduce runs/depth.png. To train on the committed depth map, run `python train.py --demo` followed by `python export_live.py`. The camera-specific model is camera_model.json. The baseline remains model.json.


## Stress test · camera failure versus fog
Run `python stress.py`. The [baseline](baseline_stress.json) and [updated report](stress_results.json) both use the same DA3-derived reference and 21 simulated densities, with no model retraining.

| Perturbation | Earlier UNKNOWN | Revised UNKNOWN | Remaining incorrect labels |
| --- | ---: | ---: | ---: |
| Partial black cover, three placements | 21/63 | 63/63 | 0 |
| One-pixel shift | 21/21 | 21/21 | 0 |
| Gaussian blur | 21/21 | 21/21 | 0 |
| Brightness ×1.30 | 0/21 | 17/21 | 1 |
| Brightness ×0.65 | 2/21 | 2/21 | 2 |
| Nominal | 0/21 | 0/21 | 0 |

An UNKNOWN is the target for shifted, obscured and blurred frames. For exposure changes it is lost coverage. The 8 by 6 grid compares new clipping against the clear scene. Python also checks localized texture loss. The browser implements the clipping check on the demo scene. These are development stress cases used to tune thresholds, not independent field validation.

POST /v1/review accepts partial and glare scenarios. For real aligned pairs, inspect_camera.py now runs the full local investigation with simulated routes. Its JSON omits image bytes and executable incident IDs. A successful fit only supports a hypothesis of depth-dependent attenuation.

## Exposure compensation experiment
The Python and on-device classifiers fit log retention against median relative depth in the three textured regions. The intercept estimates uniform gain. Only well-fitting low-gain observations receive a correction. The displayed retention always stays raw. The slope has no physical distance units. The model assumes aligned geometry and approximately linear global lighting changes. Local shadows, clipping and automatic tone mapping can violate those assumptions.

Run python exposure_eval.py for a paired comparison on the same frames. [Results](exposure_results.json) cover 287 simulated frames across seven gains. Both variants abstained on nine. Among 278 scored frames the uncorrected head made 24 errors and the corrected head made eight. This isolates the head before route-level consistency checks. The scene is fixed and all data are synthetic. [Updated stress test](corrected_stress.json) supersedes the intermediate regional-check results above. In the dim subset there are now 19 correct and two withheld predictions.
