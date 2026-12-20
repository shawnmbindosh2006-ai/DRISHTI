"""Train a small MLP on synthetic atmospheric attenuation. Split by scene, not frame."""
import argparse
import json
import numpy as np
import torch
from torch import nn
from PIL import Image
from vision import ROOT, Evidence, fixture, reference, fog

CLASSES = ["GREEN","AMBER","RED"]


def generate(seeds, custom=None):
    xs, ys = [], []
    skipped = 0
    for seed in seeds:
        rng = np.random.default_rng(seed)
        ref, depth = custom if custom else fixture(seed)
        features = Evidence(ref,depth)
        for density in np.linspace(0,1,51):
            frame = fog(ref, depth, density, rng.uniform(195,245))
            a = np.asarray(frame,dtype=float)*rng.uniform(.94,1.06)
            a += rng.normal(0,.8,a.shape)
            values,_ = features.measure(Image.fromarray(np.clip(a,0,255).astype("uint8")))
            if values is None:
                skipped += 1
                continue
            xs.append(values)
            ys.append(int(density>=.24)+int(density>=.60))
    return torch.tensor(xs,dtype=torch.float32),torch.tensor(ys),skipped


def train(custom=None, out=ROOT):
    torch.manual_seed(53)
    torch.set_num_threads(1)
    x,y,skipped = generate(range(12),custom)
    val,target,abstained = generate(range(100,104),custom)
    if len(set(y.tolist()))<3 or len(target)==0:
        raise ValueError("Insufficient usable training or evaluation frames")
    mean,std = x.mean(0),x.std(0).clamp_min(.001)
    net = nn.Sequential(nn.Linear(3,12),nn.Tanh(),nn.Linear(12,3))
    opt = torch.optim.AdamW(net.parameters(),lr=.035)
    for _ in range(260):
        loss = nn.functional.cross_entropy(net((x-mean)/std),y)
        opt.zero_grad()
        loss.backward()
        opt.step()
    pred = net((val-mean)/std).argmax(1)
    matrix = torch.bincount(3*target+pred,minlength=9).reshape(3,3)
    report = dict(domain="synthetic only",split="held-out noise, same camera" if custom else "held-out procedural road seeds",
                  train=len(y),train_abstained=skipped,test=len(target),test_abstained=abstained,
                  accuracy_on_scored=round(float((pred==target).float().mean()),4),
                  classes=CLASSES,confusion_actual_rows=matrix.tolist())
    params = dict(classes=CLASSES,mean=mean.tolist(),std=std.tolist())
    for k,t in zip(["w1","b1","w2","b2"],net.parameters()):
        params[k]=t.detach().tolist()
    out.mkdir(parents=True,exist_ok=True)
    (out/"model.json").write_text(json.dumps(params,indent=2)+"\n")
    (out/"evaluation.json").write_text(json.dumps(report,indent=2)+"\n")
    print(report)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--camera", nargs=2, metavar=("IMAGE","DEPTH_NPY"))
    p.add_argument("--demo",action="store_true")
    args=p.parse_args()
    if args.demo:
        from vision import calibrated_fixture
        import shutil
        target=ROOT/"runs"/"da3"
        train(calibrated_fixture(),target)
        shutil.copyfile(target/"model.json",ROOT/"camera_model.json")
        shutil.copyfile(target/"evaluation.json",ROOT/"camera_eval.json")
    elif args.camera:
        train(reference(*args.camera),ROOT/"runs")
    else:
        train()

