"""CPU-only calibration using the 37 MB DA3-Small quantized ONNX export."""
import argparse
import hashlib
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from PIL import Image, ImageOps

NAME = "da3_s_504x378_int8.onnx"
URL = "https://huggingface.co/ohaiibuzzle/DA3-ONNX/resolve/main/" + NAME
SHA256 = "9194a0d5602d71e6407aabeb50ebe5bde9fb25d0c35514b7ef868219034e14d7"


def weights():
    path=Path("runs")/NAME
    if not path.exists():
        path.parent.mkdir(parents=True,exist_ok=True)
        with urlopen(URL,timeout=90) as response:
            data=response.read(40_000_000)
        if hashlib.sha256(data).hexdigest()!=SHA256:
            raise ValueError("Downloaded checkpoint does not match the model card")
        path.write_bytes(data)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SHA256:
        raise ValueError("Incorrect cached checkpoint")
    return path


def preprocess(im):
    rgb=np.asarray(im.convert("RGB").resize((504,378),Image.Resampling.BILINEAR),dtype=np.float32)/255
    x=(rgb-[.485,.456,.406])/[.229,.224,.225]
    return np.ascontiguousarray(x.transpose(2,0,1)[None],dtype=np.float32)


def predict(im):
    import onnxruntime as ort
    session=ort.InferenceSession(str(weights()),providers=["CPUExecutionProvider"])
    z=session.run(["depth"],{"image":preprocess(im)})[0][0]
    if z.shape!=(378,504) or not np.isfinite(z).all() or z.std()<1e-6:
        raise ValueError("No usable depth variation")
    return z


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("image",nargs="?")
    p.add_argument("--fixture",action="store_true")
    args=p.parse_args()
    if args.fixture:
        from vision import fixture
        im,_=fixture(42)
    elif args.image:
        im=ImageOps.exif_transpose(Image.open(args.image))
    else:
        p.error("Supply a reference image or --fixture")
    z=predict(im)
    np.save("runs/depth.npy",z,allow_pickle=False)
    lo,hi=np.percentile(z,[2,98])
    if hi<=lo:
        raise ValueError("Collapsed depth map")
    preview=Image.fromarray(np.uint8(np.clip((z-lo)/(hi-lo),0,1)*255))
    preview.save("runs/depth.png")
    print("DA3-Small ONNX inference",z.shape,"relative depth percentiles",float(lo),float(hi))
