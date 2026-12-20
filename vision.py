"""Fixed camera visibility evidence. All depths are unitless, near to far."""
from functools import lru_cache
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).parent
SIZE = (320, 180)


def fixture(seed=0):
    """A small procedural road with three roadside markers and known scene layers."""
    rng = np.random.default_rng(seed)
    sky = Image.new("RGB", SIZE, (171, 198, 218))
    z = Image.new("L", SIZE, 255)
    pen, layers = ImageDraw.Draw(sky), ImageDraw.Draw(z)
    for x in range(0, 320, 13):
        y = int(rng.integers(46, 83))
        pen.rectangle((x, y, x+12, 92), fill=(88, 112, int(rng.integers(100, 147))))
        layers.rectangle((x, y, x+12, 92), fill=220)
        for j in range(y+3, 85, 7):
            pen.line((x+2,j,x+8,j), fill=(177,190,196), width=2)
    pen.rectangle((0, 90, 320, 180), fill=(107, 129, 98))
    pen.polygon([(150,90),(170,90),(295,180),(25,180)], fill=(65,75,82))
    for y in range(90,180):
        layers.line((0,y,320,y),fill=int(20+193*np.exp(-(y-90)/25)))
    for y in (94,101,116,145):
        pen.line((160,y,160,y+max(2,(y-90)//3)),fill="white",width=1+(y-90)//18)
    for x,y,w,d in [(189,96,9,205),(100,113,16,120),(276,156,27,46)]:
        h = y-3*w
        for p in (pen,layers):
            p.rectangle((x-2,h,x+2,y),fill=d if p==layers else "#263341")
            p.rectangle((x-w,h-w,x+w,h+w),fill=d if p==layers else "#faf5db")
        pen.rectangle((x-w,h-w,x+w,h+w),outline="#222f3c",width=2)
        pen.polygon([(x-w+3,h+3),(x,h-w+3),(x+w-3,h+3)],fill="#a83d29")
    return sky, np.asarray(z,dtype=float)/255


def reference(path, depth_path):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB").resize(SIZE)
    depth = np.load(depth_path, allow_pickle=False)
    if depth.ndim != 2 or not np.isfinite(depth).all():
        raise ValueError("Expected a finite 2D depth map")
    d = np.asarray(Image.fromarray(depth.astype("float32")).resize(SIZE))
    lo, hi = np.percentile(d,[2,98])
    if hi <= lo:
        raise ValueError("Depth has no variation")
    return im, np.clip((d-lo)/(hi-lo),0,1)


def fog(image, depth, density, air=226):
    t = np.exp(-3.2 * density * depth)[..., None]
    return Image.fromarray(np.clip(np.asarray(image)*t+air*(1-t),0,255).astype("uint8"))


def gradients(image):
    a = np.asarray(image.convert("L"), dtype=float)
    return np.stack([np.diff(a,axis=0,append=a[-1:]),np.diff(a,axis=1,append=a[:,-1:])],-1)


class Evidence:
    def __init__(self, ref, depth):
        self.base = gradients(ref)
        strength = np.linalg.norm(self.base,axis=-1)
        # Suppress depth discontinuities so fog boundaries don't become new edges.
        flat = np.maximum(*map(np.abs,np.gradient(depth))) < .045
        self.groups = []
        for lo,hi in [(0,.32),(.32,.65),(.65,1.01)]:
            mask = (depth>=lo) & (depth<hi) & (strength>14) & flat
            if mask.sum()<15:
                raise ValueError("Insufficient textured features across depth bands")
            self.groups.append(mask)

    def measure(self, frame):
        a = np.asarray(frame.convert("L"),dtype=float)
        if a.std()<3 or a.mean()<12 or a.mean()>249:
            return None, "uniform or obscured lens"
        g = gradients(frame)
        ratios = []
        for mask in self.groups:
            v,w = self.base[mask],g[mask]
            ratios.append(float(np.clip(np.median((v*w).sum(1)/(v*v).sum(1)),0,1.3)))
        if ratios[0]<.18:
            return None, "near features missing or misaligned"
        if max(ratios)-min(ratios)<.1 and max(ratios)<.73:
            return None, "uniform loss of contrast"
        if ratios[2]>ratios[0]+.19 or ratios[1]>ratios[0]+.19:
            return None, "inconsistent depth evidence"
        return ratios, "usable"


@lru_cache(maxsize=1)
def weights(path):
    return json.loads(path.read_text())


def classify(values,model):
    m = weights(model)
    x = (np.array(values)-m["mean"])/m["std"]
    h = np.tanh(x @ np.array(m["w1"]).T + m["b1"])
    logits = h @ np.array(m["w2"]).T + m["b2"]
    return m["classes"][int(logits.argmax())]


def exposure_fit(depth,evidence,values):
    """Fit log(retained contrast) = log(gain) - extinction * relative depth."""
    raw=np.asarray(values,dtype=float)
    if raw.shape!=(3,) or raw.min()<.02:
        return raw,{"applied":False}
    x=np.array([np.median(depth[m]) for m in evidence.groups])
    y=np.log(raw)
    slope,offset=np.polyfit(x,y,1)
    error=float(np.max(np.abs(y-(offset+slope*x))))
    gain=float(np.exp(offset))
    apply=bool(.45<=gain<=.85 and -.05>slope>=-4.0 and error<.12)
    return (raw/gain if apply else raw),dict(applied=apply,gain=round(gain,3),
        log_residual=round(error,4),relative_extinction=round(float(-slope),3))


def assess(ref,depth,frame,age=0,model=ROOT/"model.json"):
    if not np.isfinite(age) or age<0:
        return "UNKNOWN", [], "invalid frame age"
    if age>90:
        return "UNKNOWN", [], "stale frame"
    try:
        evidence=Evidence(ref,depth)
        fault=regional_fault(ref,frame)
        if fault:
            return "UNKNOWN", [], fault
        values, reason = evidence.measure(frame)
    except ValueError as e:
        return "UNKNOWN", [], str(e)
    if values is None:
        return "UNKNOWN", [], reason
    corrected,_=exposure_fit(depth,evidence,values)
    return classify(corrected,model), [round(v,3) for v in values], reason


def simulate(ref,depth,scenario,density):
    if scenario=="partial":
        frame=fog(ref,depth,density)
        ImageDraw.Draw(frame).rectangle((0,0,SIZE[0]//3,SIZE[1]),fill="black")
        return frame
    if scenario in ("glare","dim"):
        from PIL import ImageEnhance
        return ImageEnhance.Brightness(fog(ref,depth,density)).enhance(1.3 if scenario=="glare" else .65)
    if scenario=="blocked":
        return Image.new("RGB",SIZE,"black")
    if scenario=="blur":
        return ref.filter(ImageFilter.GaussianBlur(6))
    if scenario=="fog":
        return fog(ref,depth,density)
    return ref.copy()



def calibrated_fixture():
    """Known clear fixture, paired with the quantized DA3 output from run 50585476285."""
    ref,_=fixture(42)
    with Image.open(ROOT/"da3.png") as depth:
        z=np.asarray(depth.resize(SIZE),dtype=float)/255
    return ref,z


def regional_fault(ref,frame):
    # Compare corresponding tiles so a naturally dark region is not itself a fault.
    if ref.size!=frame.size:
        return "unregistered image size"
    base=np.asarray(ref.convert("L"),dtype=float)
    obs=np.asarray(frame.convert("L"),dtype=float)
    h,w=base.shape
    if h<6 or w<8:
        return "insufficient resolution"
    def tiles(a):
        return a[:h//6*6,:w//8*8].reshape(6,h//6,8,w//8).transpose(0,2,1,3)
    a,b=tiles(base),tiles(obs)
    axes=(2,3)
    clipped=((b<5)|(b>250)).mean(axis=axes)
    prior=((a<5)|(a>250)).mean(axis=axes)
    new=np.maximum(0,clipped-prior)
    if (new>.88).sum()>=3 or new.mean()>.14:
        return "new black or saturated regions"
    lost=(a.std(axis=axes)>12)&(b.std(axis=axes)<.55)
    if lost.sum()>=4:
        return "regional texture loss"
    return None
