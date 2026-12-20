"""Make a self-contained, offline replay. No network calls or cloud credentials."""
from dispatch import review, approve
from vision import ROOT
import json

def build():
    records={}
    for mode in ["partial","glare","dim","clear","blocked","blur","stale","fog"]:
        for value in (range(0,101,5) if mode in ("fog","partial","glare","dim") else [0]):
            r=review({"scenario":mode,"density":value/100})
            r["incident"]=mode+str(value)
            if r["action"]=="REQUEST_REVIEW":
                r["previews"]={str(i):approve(r,i) for i in [15,30]}
            r.pop("expires")
            r["planner"]="Recorded local policy"
            records[r["incident"]]=r
    text=(ROOT/"lab.html").read_text(encoding="utf-8")
    start=text.index("async function post(")
    end=text.index("function showImage",start)
    playback="""async function post(path,data){
      if(path==='review')return records[data.scenario+(['fog','partial','glare','dim'].includes(data.scenario)?Math.round(data.density*20)*5:0)]
      return records[data.incident].previews[data.delay_minutes]
    }
    """
    text=text[:start]+"const records="+json.dumps(records,separators=(",",":"))+"\n"+playback+text[end:]
    text=text.replace('type="range"','type="range" step="5"').replace("CAMERA LAB","OFFLINE REPLAY")
    text=text.replace("Change visibility on segment S1.","Recorded classifier outputs · Change visibility on S1.")
    (ROOT/"runs").mkdir(exist_ok=True)
    (ROOT/"runs"/"replay.html").write_text(text,encoding="utf-8")

if __name__=="__main__":
    build()


