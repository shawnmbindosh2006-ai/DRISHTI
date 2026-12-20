"""Stage an explicit allowlist. Never deploy a working tree with private camera files."""
from pathlib import Path
from shutil import copyfile

root=Path(__file__).parent
target=root/"runs"/"lambda"
target.mkdir(parents=True,exist_ok=True)
names=["corridor.py","timeline.py","cloud.py","vision.py","dispatch.py","contract.json","model.json","camera_model.json","da3.png"]
if any(p.name not in names+["requirements.txt"] for p in target.iterdir()):
    raise RuntimeError("Unexpected files in staging folder")
for f in names:
    copyfile(root/f,target/f)
(target/"requirements.txt").write_text((root/"requirements.txt").read_text()+"\naws-lambda-powertools>=3,<4\n")



