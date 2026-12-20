"""Read-only investigation tools with deterministic dispatch boundaries."""
import base64
import io
import json
import math

import re
import time
import uuid
import numpy as np
from PIL import Image
from vision import ROOT, assess, calibrated_fixture, simulate, fog, Evidence, exposure_fit

CONTRACT = json.loads((ROOT/"contract.json").read_text(encoding="utf-8"))
TOOLS = {
    "check_camera": "Read frame freshness, evidence status and contrast retention.",
    "test_haze": "Compare depth attenuation to uniform contrast loss.",
    "trace_routes": "Find buses on the affected segment and count their stops.",
    "check_alternative": "Test a less foggy counterfactual against the classifier."
}


def number(value,low,high):
    if type(value) not in (int,float) or not math.isfinite(value) or not low<=value<=high:
        raise ValueError("Numeric field outside bounds")
    return value


def token(value):
    if not isinstance(value,str) or not re.fullmatch("[A-Za-z0-9_-]{1,32}",value):
        raise ValueError("Invalid identifier")
    return value


def normalize(data):
    if not isinstance(data,dict):
        raise ValueError("Expected a JSON object")
    r={**CONTRACT["request"],**data}
    token(r["camera"])
    token(r["segment"])
    if r["scenario"] not in CONTRACT["scenarios"]:
        raise ValueError("Unknown scenario")
    number(r["density"],0,1)
    number(r["age_seconds"],0,86400)
    if not isinstance(r["routes"],list) or len(r["routes"])>100:
        raise ValueError("Invalid routes")
    ids=set()
    for row in r["routes"]:
        if not isinstance(row,dict) or token(row.get("id")) in ids:
            raise ValueError("Invalid or duplicated bus")
        ids.add(row["id"])
        for key in ("segments","stops"):
            if not isinstance(row.get(key),list) or len(row[key])>100:
                raise ValueError("Invalid route")
        for seg in row["segments"]:
            token(seg)
    return r


def png(image):
    out=io.BytesIO()
    image.save(out,"PNG")
    return "data:image/png;base64,"+base64.b64encode(out.getvalue()).decode()


def compare_hypotheses(ref,depth,values):
    # A uniform exposure change should reduce all gradient bands similarly.
    evidence=Evidence(ref,depth)
    x,lighting=exposure_fit(depth,evidence,values)
    flat=float(np.linalg.norm(x-x.mean()))
    scores=[]
    for b in np.linspace(0,1,11):
        template,_=evidence.measure(fog(ref,depth,b))
        if template is not None:
            scores.append((float(np.linalg.norm(x-template)),float(b)))
    residual,density=min(scores,default=(10.,0.))
    return {"lighting":lighting,"best_simulated_density":round(density,2),"depth_error":round(residual,3),
            "uniform_error":round(flat,3),"favours_depth":residual+.04<flat and residual<.22}


def bedrock_probe(client,model,invoke):
    """Converse can choose tools to inspect. No mutation tools or prose-based decisions."""
    specs=[{"toolSpec":{"name":k,"description":d,"inputSchema":{"json":{"type":"object","properties":{}}}}}
           for k,d in TOOLS.items()]
    messages=[{"role":"user","content":[{"text":"Investigate this school camera. First check_camera. If usable, test the evidence and inspect route exposure. Stop when supported."}]}]
    used=[]
    for _ in range(4):
        response=client.converse(modelId=model,messages=messages,toolConfig={"tools":specs},
                                 inferenceConfig={"maxTokens":240,"temperature":0})
        msg=response["output"]["message"]
        blocks=[x["toolUse"] for x in msg["content"] if "toolUse" in x]
        if not blocks:
            break
        messages.append(msg)
        results=[]
        for call in blocks:
            name=call["name"]
            if name not in TOOLS or name in used or (not used and name!="check_camera"):
                return used
            used.append(name)
            output=invoke(name)
            results.append({"toolResult":{"toolUseId":call["toolUseId"],"content":[{"json":output}]}})
            if output.get("status")=="UNKNOWN":
                return used
        messages.append({"role":"user","content":results})
    return used


def review(data,client=None,model=None):
    r=normalize(data)
    ref,depth=calibrated_fixture()
    frame=simulate(ref,depth,r["scenario"],r["density"])
    age=120 if r["scenario"]=="stale" else r["age_seconds"]
    return investigate(r,ref,depth,frame,age,ROOT/"camera_model.json","synthetic",client,model)


def investigate(r,ref,depth,frame,age,head,source,client=None,model=None):
    status,values,reason=assess(ref,depth,frame,age,head)
    trace=[]
    cache={}
    def invoke(name):
        if name in cache:
            return cache[name]
        if name=="check_camera":
            result={"status":status,"reason":reason,"retention":values,"age_seconds":age}
        elif status=="UNKNOWN":
            result={"skipped":"Evidence unavailable"}
        elif name=="test_haze":
            result=compare_hypotheses(ref,depth,values)
        elif name=="trace_routes":
            matches=[b for b in r["routes"] if r["segment"] in b["segments"]]
            result={"buses":[b["id"] for b in matches],"stop_visits":sum(len(b["stops"]) for b in matches)}
        elif name=="check_alternative":
            b=invoke("test_haze")["best_simulated_density"]/2
            alt=assess(ref,depth,fog(ref,depth,b),model=head)[0]
            result={"simulated_density":b,"simulated_status":alt,"forecast":False}
        else:
            raise ValueError("Unknown tool")
        trace.append({"tool":name,"result":result})
        cache[name]=result
        return result

    planner="local-policy"
    selected=[]
    if model and client:
        try:
            selected=bedrock_probe(client,model,invoke)
            if selected:
                planner="bedrock+policy"
        except Exception:
            planner="local-policy (Bedrock unavailable)"
    invoke("check_camera")
    affected=[]
    action="MONITOR"
    if status in ("AMBER","RED"):
        if not invoke("test_haze")["favours_depth"]:
            status="UNKNOWN"
            reason="Ambiguous depth pattern"
        else:
            affected=invoke("trace_routes")["buses"]
            invoke("check_alternative")
            if affected:
                action="REQUEST_REVIEW"
    if status=="UNKNOWN":
        action="VERIFY_CAMERA"
    return {"incident":uuid.uuid4().hex,"camera":r["camera"],"status":status,"reason":reason,
            "action":action,"affected":affected,"retention":values,"source":source,
            "planner":planner,"selected_tools":selected,"trace":trace,"image":png(frame),
            "depth":png(Image.fromarray(np.uint8(depth*255))),"reference":png(ref),"expires":int(time.time())+300}


def approval_request(data):
    if not isinstance(data,dict) or not re.fullmatch("[a-f0-9]{32}",str(data.get("incident",""))):
        raise ValueError("Invalid incident")
    delay=number(data.get("delay_minutes"),1,120)
    if type(delay)!=int:
        raise ValueError("Use whole minutes")
    return data["incident"],delay


def approve(row,delay):
    if row is None or row["expires"]<=time.time():
        raise ValueError("Missing or expired incident")
    if row["action"]!="REQUEST_REVIEW" or not row["affected"]:
        raise ValueError("Not eligible for a delay preview")
    if row.get("delay",delay)!=delay:
        raise ValueError("Already reviewed with a different delay")
    return {"message":f"Pickup delayed by {delay} minutes.",
            "hindi":f"स्कूल बस {delay} मिनट देर से आएगी।",
            "affected":row["affected"],"delivery":"preview-only"}


