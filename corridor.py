"""Bounded corridor replay and exact inspection allocation over simulated routes."""
from itertools import combinations
from dispatch import normalize, token
from timeline import timeline


def allocation(segments, routes, budget):
    """Count a route only once, even if it crosses multiple review locations."""
    options=sorted(k for k,v in segments.items() if v["state"]!="MONITOR")
    visits={r["id"]:len(r["stops"]) for r in routes}

    def score(choice):
        buses={b for s in choice for b in segments[s]["buses"]}
        return sum(visits[b] for b in buses),len(buses),-len(choice)

    choices=(c for n in range(min(budget,len(options))+1)
             for c in combinations(options,n))
    best=max(choices,key=score)
    covered=sorted({b for s in best for b in segments[s]["buses"]})
    return dict(inspect=list(best),covered_routes=covered,stop_visits=score(best)[0],
                pending=[s for s in options if s not in best])


def corridor(data):
    if not isinstance(data,dict):
        raise ValueError("Expected corridor object")
    cameras=data.get("cameras")
    budget=data.get("budget",1)
    if type(budget)!=int or not 0<=budget<=4:
        raise ValueError("Inspection budget must be 0 to 4")
    if not isinstance(cameras,list) or not 1<=len(cameras)<=12:
        raise ValueError("Expected 1 to 12 cameras")
    routes=normalize({"routes":data.get("routes")})["routes"]
    groups={s:[] for route in routes for s in route["segments"]}
    if not 1<=len(groups)<=12:
        raise ValueError("Expected 1 to 12 distinct road segments")
    seen=set()
    count=0
    for item in cameras:
        if not isinstance(item,dict):
            raise ValueError("Invalid camera")
        camera=token(item.get("camera"))
        segment=token(item.get("segment"))
        if camera in seen or segment not in groups:
            raise ValueError("Duplicate camera or unmapped segment")
        seen.add(camera)
        frames=item.get("frames")
        if not isinstance(frames,list):
            raise ValueError("Missing frames")
        count+=len(frames)
        if count>72:
            raise ValueError("Maximum 72 samples per request")
        point=timeline(item)["points"][-1]
        groups[segment].append({"camera":camera,**point})

    segments={}
    for segment,reports in sorted(groups.items()):
        alert=[r for r in reports if r["status"] in ("AMBER","RED")]
        green=any(r["status"]=="GREEN" for r in reports)
        latched=any(r["review_latched"] for r in reports)
        gaps=not reports or any(r["status"]=="UNKNOWN" for r in reports)
        if alert and green:
            state="CONFLICT"
        elif len(alert)>=2:
            state="MULTIPLE_SIGNALS"
        elif alert:
            state="SINGLE_SIGNAL"
        elif latched:
            state="UNRESOLVED"
        elif gaps:
            state="EVIDENCE_GAP"
        else:
            state="MONITOR"
        segments[segment]=dict(state=state,reports=reports,has_gap=gaps,
            buses=sorted(r["id"] for r in routes if segment in r["segments"]))
    return dict(source="synthetic",diagnostic_only=True,segments=segments,
                plan=allocation(segments,routes,budget),
                expanded_plan=allocation(segments,routes,budget+1))
