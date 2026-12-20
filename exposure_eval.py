"""Paired ablation on unseen exposure factors, held scene geometry fixed."""
import json
import numpy as np
from PIL import ImageEnhance
from vision import ROOT, calibrated_fixture, Evidence, fog, exposure_fit, classify, regional_fault


def compare():
    ref,z=calibrated_fixture()
    e=Evidence(ref,z)
    rows=[]
    for gain in [.52,.61,.74,.82,.94,1.0,1.06]:
        r=dict(gain=gain,frames=41,abstained=0,raw_errors=0,adjusted_errors=0,applied=0)
        for b in np.linspace(0,1,41):
            f=ImageEnhance.Brightness(fog(ref,z,b)).enhance(gain)
            v,_=e.measure(f)
            if not v or regional_fault(ref,f):
                r["abstained"]+=1
                continue
            label="GREEN" if b<.24 else "AMBER" if b<.60 else "RED"
            adjusted,info=exposure_fit(z,e,v)
            r["applied"]+=int(info["applied"])
            for key,x in [("raw_errors",v),("adjusted_errors",adjusted)]:
                r[key]+=int(classify(x,ROOT/"camera_model.json")!=label)
        rows.append(r)
    return rows


if __name__=="__main__":
    print(json.dumps(compare(),indent=2))
