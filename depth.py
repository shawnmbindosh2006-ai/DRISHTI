"""One-time, local DA3 calibration. No image leaves this process."""
import argparse
from pathlib import Path

def calibrate(image,output):
    import numpy as np
    import torch
    from PIL import Image, ImageOps
    from depth_anything_3.api import DepthAnything3
    model = DepthAnything3.from_pretrained("depth-anything/DA3-SMALL")
    model = model.to("cuda" if torch.cuda.is_available() else "cpu").eval()
    ref = ImageOps.exif_transpose(Image.open(image)).convert("RGB")
    with torch.inference_mode():
        result = model.inference([ref],process_res=504)
    depth = np.asarray(result.depth[0],dtype=np.float32)
    if depth.ndim!=2 or not np.isfinite(depth).all() or depth.std()==0:
        raise ValueError("Invalid DA3 prediction")
    output.parent.mkdir(parents=True,exist_ok=True)
    np.save(output,depth,allow_pickle=False)
    print("Saved relative depth",depth.shape,output)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("image")
    p.add_argument("--out",default="runs/depth.npy",type=Path)
    args=p.parse_args()
    calibrate(args.image,args.out)
