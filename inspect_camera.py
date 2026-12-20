"""Evaluate a registered pair from one fixed camera or synthesize a test image."""
import argparse
import json
from PIL import Image, ImageOps
from vision import ROOT, SIZE, reference, assess, fog

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("reference")
    p.add_argument("depth")
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument("--frame")
    g.add_argument("--density",type=float)
    p.add_argument("--age",type=float,default=0)
    p.add_argument("--camera-model",action="store_true")
    args=p.parse_args()
    ref,d=reference(args.reference,args.depth)
    if args.frame:
        im=ImageOps.exif_transpose(Image.open(args.frame)).convert("RGB").resize(SIZE)
    else:
        if not 0<=args.density<=1:
            p.error("density must be in [0,1]")
        im=fog(ref,d,args.density)
    model=ROOT/("runs/model.json" if args.camera_model else "model.json")
    status,retention,reason=assess(ref,d,im,args.age,model)
    print(json.dumps(dict(status=status,retention=retention,reason=reason,
                          source="camera" if args.frame else "synthetic")))
