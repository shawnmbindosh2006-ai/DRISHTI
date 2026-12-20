"""IAM-authorized API Gateway → Lambda. No delivery to real recipients."""
import base64
import json
import os
import time
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, BotoCoreError
from aws_lambda_powertools import Logger, Metrics
from aws_lambda_powertools.metrics import MetricUnit
from dispatch import review, approval_request, approve

log=Logger(service="margdrishti")
metrics=Metrics(namespace="MargDrishti",service="review")


def handle(path,data):
    table=boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])
    if path=="/v1/corridor":
        from corridor import corridor
        return corridor(data)
    if path=="/v1/timeline":
        from timeline import timeline
        return timeline(data)
    if path=="/v1/review":
        model=os.getenv("MODEL_ID","")
        client=None
        if model:
            client=boto3.client("bedrock-runtime",config=Config(connect_timeout=1,read_timeout=3,
                                                             retries={"total_max_attempts":1}))
        row=review(data,client,model)
        state={k:row[k] for k in ["incident","affected","action","expires","status"]}
        table.put_item(Item=state,ConditionExpression="attribute_not_exists(incident)")
        log.info("review",extra={"incident":row["incident"],"verdict":row["status"],"planner":row["planner"]})
        metrics.add_metric(name="Review"+row["status"],unit=MetricUnit.Count,value=1)
        return row
    if path!="/v1/approve":
        raise ValueError("Unknown endpoint")
    incident,delay=approval_request(data)
    key={"incident":incident}
    item=table.get_item(Key=key,ConsistentRead=True).get("Item")
    result=approve(item,delay)
    try:
        table.update_item(Key=key,UpdateExpression="SET #d = :d",
            ConditionExpression="attribute_exists(incident) AND #exp > :now AND (attribute_not_exists(#d) OR #d = :d)",
            ExpressionAttributeNames={"#d":"delay","#exp":"expires"},
            ExpressionAttributeValues={":d":delay,":now":int(time.time())})
    except ClientError as e:
        if e.response["Error"]["Code"]=="ConditionalCheckFailedException":
            raise ValueError("Expired or conflicting review") from e
        raise
    # A fixed key makes retries converge to a single private preview object.
    s3=boto3.client("s3")
    params={"Bucket":os.environ["AUDIO_BUCKET"],"Key":f"preview/{incident}.mp3"}
    try:
        try:
            s3.head_object(**params)
        except ClientError as err:
            if err.response["Error"]["Code"] not in ("404","NoSuchKey","403"):
                raise
            audio=boto3.client("polly").synthesize_speech(Text=result["hindi"],LanguageCode="hi-IN",
                OutputFormat="mp3",VoiceId="Aditi",Engine="standard")["AudioStream"]
            try:
                s3.put_object(**params,Body=audio.read(),ContentType="audio/mpeg")
            finally:
                audio.close()
        result["audio_url"]=s3.generate_presigned_url("get_object",Params=params,ExpiresIn=120)
    except (ClientError,BotoCoreError):
        result["audio_error"]="Text preview only. Retry to request speech."
    log.info("preview",extra={"incident":incident,"audio":"audio_url" in result})
    metrics.add_metric(name="PreviewRequests",unit=MetricUnit.Count,value=1)
    return result


@metrics.log_metrics
def handler(event,context):
    try:
        raw=event.get("body") or "{}"
        if event.get("isBase64Encoded"):
            raw=base64.b64decode(raw,validate=True)
        if len(raw)>65536 or event.get("requestContext",{}).get("http",{}).get("method")!="POST":
            raise ValueError("Expected a small JSON POST")
        path=event["requestContext"]["http"]["path"]
        result=handle(path,json.loads(raw))
        status=200
    except (ValueError,TypeError,OverflowError,RecursionError):
        result,status={"error":"Invalid request, expired or conflicting review"},400
    except (ClientError,BotoCoreError):
        result,status={"error":"AWS dependency unavailable"},503
    return {"statusCode":status,"headers":{"Content-Type":"application/json","Cache-Control":"no-store"},
            "body":json.dumps(result)}


