"""Stateless replay of a fixed camera. No incident writes or external calls."""
from vision import ROOT, calibrated_fixture, simulate, assess


def timeline(data):
    frames=data.get("frames") if isinstance(data,dict) else None
    if not isinstance(frames,list) or not 1<=len(frames)<=24:
        raise ValueError("Expected 1 to 24 ordered samples")
    ref,depth=calibrated_fixture()
    points=[]
    active=False
    bad=good=0
    for i,value in enumerate(frames):
        if type(value) in (int,float) and 0<=value<=1:
            mode,density="fog",value
        elif value in ("blocked","blur","stale"):
            mode,density=value,0
        else:
            raise ValueError("Use density in [0,1], blocked, blur or stale")
        frame=simulate(ref,depth,mode,density)
        status,retention,reason=assess(ref,depth,frame,120 if mode=="stale" else 0,
                                       ROOT/"camera_model.json")
        if status=="UNKNOWN":
            bad=good=0
            phase="VERIFY_CAMERA"
        elif status=="GREEN":
            bad=0
            good+=1
            if good>=3:
                active=False
            phase="RECOVERING" if active else "MONITOR"
        else:
            good=0
            bad+=1
            active=active or bad>=2
            phase="SUSTAINED" if active else "FIRST_SIGNAL"
        points.append(dict(index=i,status=status,phase=phase,retention=retention,
                           reason=reason,review_latched=active))
    return {"points":points,"source":"synthetic","diagnostic_only":True,
            "policy":{"consecutive_alerts":2,"consecutive_clear":3}}
