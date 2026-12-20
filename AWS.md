# Cloud verification and deployment

The lab is local by default. No cloud credentials belong in the repository or browser. The deployment package uses an explicit file list in package_lambda.py and excludes all private images and training files.

## Demonstrate AWS without provisioning resources
Run the same checks as the GitHub Actions aws job in a Python 3.12 environment.

```sh
python package_lambda.py
python -m pip install -r runs/lambda/requirements.txt "moto[dynamodb,s3]>=5,<6" boto3
python aws_check.py
sam validate --region us-east-1
sam build
```

The first check invokes the Lambda handler with AWS Lambda Powertools logging and embedded metrics. Moto emulates DynamoDB and S3. A speech stub supplies placeholder bytes. The test checks the retry, conflicting approval, blocked camera and object count. The final steps use the AWS SAM CLI. Show the logs and label this section local emulation in any video. No cloud speech or model invocation occurs here.

## Live option
Use an authorized AWS sandbox with billing visibility. Provisioning and model use can incur charges. Build on Linux x86_64 with Python 3.12, or run `sam build --use-container` with Docker to package compatible native wheels. After the build, use `sam deploy --guided` and inspect the CloudFormation changes before execution. Leave ModelId blank for the local planner or supply a regional foundation model ID that supports Bedrock Converse tool use and is enabled for the account. Inference profiles need separate IAM design.

Set the Api output as the argument below. Only principals authorized for execute-api:Invoke on the routes can call them. The example uses the AWS credential provider chain locally.

```sh
python signed_preview.py https://YOUR_API.execute-api.us-east-1.amazonaws.com us-east-1
```

The signed demo submits one synthetic review and waits for a typed confirmation before requesting a Hindi preview. It saves any speech output under runs/. The API never contacts parents. An authenticated backend proxy would be needed to connect a public browser app to this IAM endpoint.

DynamoDB uses conditional writes and a five-minute logical lifetime. TTL deletion is asynchronous. Audio links expire in two minutes. S3 lifecycle expiry is one day. Remove demo objects from the dedicated bucket before deleting the stack with SAM. Check retained logs and any remaining resources after teardown.
