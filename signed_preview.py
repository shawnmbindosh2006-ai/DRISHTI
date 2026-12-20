"""Signed smoke test for a deployed MargDrishti stack."""
import json
import re
import sys
from pathlib import Path
from urllib.request import urlopen

import boto3
from botocore.auth import SigV4Auth
from botocore.awsrequest import AWSRequest
from botocore.httpsession import URLLib3Session


def main(api,region):
    api=api.rstrip("/")
    if not re.fullmatch("[a-z0-9-]+",region) or not re.fullmatch(
            r"https://[a-z0-9]+\.execute-api\."+re.escape(region)+r"\.amazonaws\.com",api):
        raise ValueError("Use the stack API output and matching AWS region")
    credentials=boto3.Session().get_credentials()
    if not credentials:
        raise RuntimeError("No AWS identity available")
    def post(route,data):
        req=AWSRequest(method="POST",url=api+"/v1/"+route,data=json.dumps(data).encode(),
                       headers={"Content-Type":"application/json"})
        SigV4Auth(credentials.get_frozen_credentials(),"execute-api",region).add_auth(req)
        response=URLLib3Session(timeout=35).send(req.prepare())
        if response.status_code!=200:
            raise RuntimeError(f"API returned HTTP {response.status_code}")
        return json.loads(response.content)
    row=post("review",{})
    print(row["status"],row["affected"],row["planner"],row["trace"])
    if row["action"]!="REQUEST_REVIEW" or input("Preview 15 minute delay? [y/N] ").lower()!="y":
        return
    preview=post("approve",{"incident":row["incident"],"delay_minutes":15})
    print(preview["message"])
    if preview.get("audio_url"):
        path=Path("runs")/"preview.mp3"
        path.parent.mkdir(exist_ok=True)
        with urlopen(preview["audio_url"],timeout=15) as response:
            path.write_bytes(response.read())
        print(path)
    else:
        print("Speech unavailable")

if __name__=="__main__":
    main(*sys.argv[1:])
