"""Synthetic stress tests on the committed DA3 camera, without retraining."""
import json
from PIL import ImageDraw, ImageChops, ImageEnhance
from vision import ROOT, calibrated_fixture, fog, assess, simulate


def samples(ref,z):
    for i in range(21):
        b=i/20
        label="GREEN" if b<.24 else "AMBER" if b<.60 else "RED"
        f=fog(ref,z,b)
        yield "nominal",f,label
        yield "dim",ImageEnhance.Brightness(f).enhance(.65),label
        yield "bright",ImageEnhance.Brightness(f).enhance(1.30),label
        yield "shift",ImageChops.offset(f,1,0),"UNKNOWN"
        for x in (0,106,214):
            part=f.copy()
            ImageDraw.Draw(part).rectangle((x,0,x+105,179),fill="black")
            yield "partial",part,"UNKNOWN"
        yield "blur",simulate(f,z,"blur",0),"UNKNOWN"


def run():
    ref,z=calibrated_fixture()
    results={}
    for scenario,frame,label in samples(ref,z):
        r=results.setdefault(scenario,dict(total=0,correct_label=0,unknown=0,wrong_label=0,
                                           required_unknown=label=="UNKNOWN"))
        status=assess(ref,z,frame,model=ROOT/"camera_model.json")[0]
        r["total"]+=1
        key="unknown" if status=="UNKNOWN" else "correct_label" if status==label else "wrong_label"
        r[key]+=1
    return results


if __name__=="__main__":
    print(json.dumps(run(),indent=2))
