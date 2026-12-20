# MargDrishti — architecture and AWS services

*Verified 20 Dec 2026. Every claim below was produced by a command in this
repository; the exact command is named next to each one.*

## Request path

```
Traveller / dispatcher / parent  (web/, React + Three.js)
          │  HTTPS, SigV4-signed
          ▼
Amazon API Gateway  (HTTP API, IAM authorizer, 2 rps / burst 5)
          │  /v1/review  /v1/approve  /v1/timeline  /v1/corridor
          ▼
AWS Lambda  "dispatch"  (python3.12, 1024 MB, 28 s, X-Ray active)
   │   cloud.handler → dispatch.py · timeline.py · corridor.py · vision.py
   │
   ├── Amazon DynamoDB   incident store, conditional writes, TTL on `expires`
   ├── Amazon S3         private speech previews under preview/, 1-day expiry,
   │                     served only as a 120-second presigned URL
   ├── Amazon Polly      Hindi (hi-IN) delay preview, synthesised once per incident
   ├── Amazon Bedrock    optional Converse tool-use planner (MODEL_ID parameter)
   └── Amazon CloudWatch Powertools JSON logs + embedded metrics (namespace "MargDrishti")

AWS Amplify Hosting  serves web/dist  (monorepo root `web`, see web/amplify.yml)
```

## What each service actually does

| Service | Contribution | How it is used |
| --- | --- | --- |
| **Lambda** | Runs the whole decision path: vision measurement, classifier, agent policy, corridor optimiser | `cloud.handler`, one function, four routes |
| **API Gateway** | Public edge with IAM auth and throttling | `AWS::Serverless::HttpApi`, `EnableIamAuthorizer: true` |
| **DynamoDB** | Holds each incident for five minutes so an approval can be checked against the review that created it | Conditional `UpdateItem` rejects a second, different delay; TTL deletes the row |
| **S3** | Stores the generated Hindi audio privately | All public access blocked; lifecycle expiry 1 day; presigned GET valid 120 s |
| **Polly** | Turns the approved message into speech a parent can hear | `synthesize_speech(LanguageCode="hi-IN")`, cached via `head_object` so a retry does not re-synthesise |
| **Bedrock** | Optional planner that may *select* read-only tools | `bedrock-runtime` Converse; IAM policy added only when `ModelId` is set; no tool can approve or send |
| **CloudWatch** | Operational evidence | Powertools `Logger` (JSON) and `Metrics` (EMF): `ReviewUNKNOWN`, `PreviewRequests`; log group retained 7 days |
| **X-Ray** | Per-request traces through the handler | `Tracing: Active` |
| **IAM** | Least privilege | Table-scoped DynamoDB actions, `preview/*`-scoped S3 actions, Bedrock scoped to the one model ARN |
| **Amplify Hosting** | Serves the frontend | `web/amplify.yml`, build `npm ci && npm run build`, artifacts `web/dist` |

## Verification status

| Check | Command | Result |
| --- | --- | --- |
| Template is valid SAM | `sam validate --lint --region us-east-1` | **valid** |
| Deployment package builds | `python package_lambda.py && sam build` | **Build Succeeded** |
| Lambda path end to end | `python aws_check.py` (Moto-emulated DynamoDB + S3, Polly stubbed) | **PASS** — review, conditional approval, private audio object, retry caching, conflicting delay rejected, covered lens refused |
| Backend logic | `python -m unittest` | **21 tests OK** |
| Frontend build and UI | `npm run build`, `PW_CHANNEL=chrome npm run test:e2e` | build OK, **56 Playwright tests reported passing** at 1440/1280/768/375 px |

### Emulated, not deployed

**No AWS resources have been provisioned and no live AWS API call has been
made from this repository.** The Moto-based check exercises the real
`boto3` calls and the real Lambda handler against emulated DynamoDB and S3,
with Polly stubbed; it proves the code path and IAM shape, not a running
stack. Any video or writeup must label this section *local emulation*.

To go live, an authorised account with billing visibility runs:

```sh
python package_lambda.py
sam build
sam deploy --guided            # inspect the change set before confirming
python signed_preview.py https://YOUR_API.execute-api.us-east-1.amazonaws.com us-east-1
```

`signed_preview.py` sends one SigV4-signed review and waits for typed
confirmation before requesting the Hindi preview. Leave `ModelId` blank for
the local planner.

### Browser and the IAM API

The HTTP API requires SigV4 signatures, which a public browser app cannot
produce without exposing credentials. The deployed frontend therefore runs
in **SAMPLE** mode (recorded real backend output) and **LIVE** mode points at
a local or proxied backend. Connecting the hosted site to the deployed API
needs an authenticated proxy; that is deliberately out of scope rather than
faked. No `VITE_*` variable ever holds an AWS credential.
