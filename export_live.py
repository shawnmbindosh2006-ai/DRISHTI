"""Bundle the trained MLP, fixed camera calibration and browser implementation."""
from dispatch import png, CONTRACT
from vision import ROOT, calibrated_fixture, simulate, fog, Evidence
import numpy as np
from PIL import Image
import json


def build():
    ref,z=calibrated_fixture()
    evidence=Evidence(ref,z)
    groups=[]
    for mask in evidence.groups:
        indices=np.flatnonzero(mask)
        v=evidence.base[mask].astype(int)
        groups.append(np.column_stack((indices,v)).tolist())
    cfg={"centers":[float(np.median(z[m])) for m in evidence.groups],"model":json.loads((ROOT/"camera_model.json").read_text()),
         "groups":groups,"reference":png(ref),"routes":CONTRACT["request"]["routes"],
         "depth":png(Image.fromarray(np.rint(z*255).astype("uint8"))),
         "blur":png(simulate(ref,z,"blur",0)),
         "templates":[evidence.measure(fog(ref,z,b))[0] for b in np.linspace(0,1,11)]}
    text=(ROOT/"lab.html").read_text(encoding="utf-8")
    start=text.index("async function post(")
    end=text.index("function showImage",start)
    code=(ROOT/"edge.js").read_text(encoding="utf-8")
    text=text[:start]+"const calibration="+json.dumps(cfg,separators=(",",":"))+"\n"+code+"\n"+text[end:]
    text=text.replace("CAMERA LAB","ON-DEVICE INFERENCE")
    text=text.replace("Change visibility on segment S1.","Local model · Change visibility on S1.")
    (ROOT/"MargDrishti.html").write_text(text,encoding="utf-8",newline="\n")

if __name__=="__main__":
    build()
