"""Exercise the Lambda entry point with real boto3, AWS Lambda Powertools and Moto."""
import io
import json
import os
from unittest.mock import patch,Mock
import boto3
from moto import mock_aws
from cloud import handler


def request(path,payload,expected=200):
    event={"requestContext":{"http":{"path":"/v1/"+path,"method":"POST"}},"body":json.dumps(payload)}
    res=handler(event,None)
    assert res["statusCode"]==expected,res
    return json.loads(res["body"])


@mock_aws
def test_flow():
    os.environ.update(AWS_DEFAULT_REGION="us-east-1",TABLE_NAME="reviews",AUDIO_BUCKET="margdrishti-replay",MODEL_ID="")
    boto3.client("dynamodb").create_table(TableName="reviews",BillingMode="PAY_PER_REQUEST",
        KeySchema=[{"AttributeName":"incident","KeyType":"HASH"}],
        AttributeDefinitions=[{"AttributeName":"incident","AttributeType":"S"}])
    s3=boto3.client("s3")
    s3.create_bucket(Bucket="margdrishti-replay")
    assert request("timeline",{"frames":[.85,.9]})["points"][-1]["phase"]=="SUSTAINED"
    from vision import ROOT
    assert request("corridor",json.loads((ROOT/"corridor.json").read_text()))["plan"]["inspect"]==["S1"]
    r=request("review",{})
    real=boto3.client
    polly=Mock()
    polly.synthesize_speech.return_value={"AudioStream":io.BytesIO(b"mock audio")}
    with patch.object(boto3,"client",side_effect=lambda svc,**kw: polly if svc=="polly" else real(svc,**kw)):
        a={"incident":r["incident"],"delay_minutes":15}
        for _ in range(2):
            res=request("approve",a)
            assert "audio_url" in res and res["delivery"]=="preview-only"
        assert polly.synthesize_speech.call_count==1
        request("approve",{**a,"delay_minutes":20},400)
        request("approve",{**a,"incident":request("review",{"scenario":"blocked"})["incident"]},400)
    assert s3.list_objects_v2(Bucket="margdrishti-replay")["KeyCount"]==1
    print("PASS: review, conditional approval, private audio stub, retry, conflict, covered lens")


if __name__=="__main__":
    test_flow()


