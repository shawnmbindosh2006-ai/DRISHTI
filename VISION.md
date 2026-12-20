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

