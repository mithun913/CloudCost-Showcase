# CloudCost — Cloud Cost Optimizer

Portfolio showcase by Mithun M Parashar. This is a fresh source-only snapshot, excluding runtime databases, environment secrets, screenshots containing potential user information, and private repository history.

A cloud FinOps prototype that helps engineers identify potentially wasted AWS spend. This application connects a modern Next.js React frontend to a FastAPI backend that uses Boto3 and Moto to detect and analyze simulated AWS resources locally. Designed for a portfolio demo and local exploration.

## Features
- **Identify Wasted Spend:** Detects unattached EBS volumes, idle EC2 instances, and unassociated Elastic IPs.
- **Cost Anomalies:** Analyzes spend history to highlight anomalies and unexpected spikes.
- **Resource Details & Cleanup Simulation:** Slide-out drawer to view resource properties and simulate one-click cleanups without affecting real infrastructure.
- **Interactive Dashboard:** Animated metrics, 7D/30D/90D historical cost charts, filtering, search, and activity feeds.
- **Export Reports:** Generate CSV reports for stakeholders directly from the UI.

## Architecture

The prototype has a **Dual-Mode Architecture** with a mock provider and an experimental live AWS provider. Use mock mode for demos; the included credentials-based demo sign-in is not production authentication.

```text
                    ┌─────────────────────────┐
                    │       NEXT.JS           │
                    │ React, Tailwind, shadcn │
                    └────────────┬────────────┘
                                 │ REST API
                                 ▼
                    ┌─────────────────────────┐
                    │       FASTAPI           │
                    │ /api/health, /api/costs │
                    └────────────┬────────────┘
                                 │
                                 ▼
                  ┌──────────────┴──────────────┐
                  │       SCANNER FACTORY       │
                  │   (Selects mock or live)    │
                  └──────┬───────────────┬──────┘
             AWS_MODE=mock │               │ AWS_MODE=live
                           ▼               ▼
                ┌────────────────┐   ┌───────────────┐
                │ MOCK PROVIDER  │   │ LIVE PROVIDER │
                │   (Moto/Boto3) │   │   (Boto3)     │
                └────────────────┘   └───────────────┘
```

## Modes & Configuration

Controlled by the `AWS_MODE` environment variable in the repository-root `.env` file.

### 1. Mock Mode (Default)
`AWS_MODE=mock`
- Uses **Moto** to intercept Boto3 calls and simulate an AWS account locally.
- Requires NO real AWS credentials.
- Intended for local development without real AWS access.

### 2. Experimental Live AWS Mode

**Do not expose this prototype publicly with real AWS access.** The demo sign-in looks up users by email and does not verify passwords. A production deployment requires real authentication, authorization review, secret management and security testing before connecting cloud accounts.

`AWS_MODE=live`
- Connects to a real AWS account using your standard AWS credentials (`~/.aws/credentials` or environment variables like `AWS_PROFILE`).
- **Strictly Read-Only**. The live scanner is architected to never call mutating APIs (no `DeleteVolume`, no `TerminateInstances`).
- **Least Privilege IAM Policy**: To run in Live Mode safely, create an IAM user/role with *only* these permissions:
  ```json
  {
      "Version": "2012-10-17",
      "Statement": [
          {
              "Effect": "Allow",
              "Action": [
                  "ec2:DescribeVolumes",
                  "ec2:DescribeInstances",
                  "ec2:DescribeAddresses",
                  "cloudwatch:GetMetricStatistics"
              ],
              "Resource": "*"
          }
      ]
  }
  ```

## Prototype Security Design

The scanner is designed for **read-only access**. These are design features, not an assurance that the demo is production-secure. 
- It uses AWS `sts:AssumeRole` with a unique, cryptographically secure `ExternalId` for every tenant to prevent confused deputy attacks.
- It only requires `ReadOnlyAccess` and is structurally prohibited from calling AWS mutation APIs.
- Temporary AWS credentials exist only in memory during the scan.
- See [SECURITY.md](SECURITY.md) for full architectural details.

## Tech Stack
- **Frontend:** Next.js 14, React, Tailwind CSS, shadcn/ui, Framer Motion, Recharts
- **Backend:** FastAPI, Python 3.10+, Uvicorn, Boto3
- **Testing/Mocking:** Pytest, Moto, HTTPX

## Local Setup

### Configure local environment

This showcase contains no runtime database or environment secrets. Use a fresh local SQLite database and generate your own secrets.

From the repository root:

```bash
cp .env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Set `INTERNAL_API_SECRET` to the first generated value (Next.js and FastAPI must agree), and `NEXTAUTH_SECRET` to the second, different value. Both local processes read the root `.env`. Set an appropriate private SQLite path; use the example path for a fresh demo database. Keep `AWS_MODE=mock` and never commit `.env` or local databases. If any old secrets were used outside local development, replace them in those environments and invalidate old sessions.

### 1. Start the Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
> The API will run at http://localhost:8000. It intercepts all Boto3 calls automatically to use Moto's simulated environment.

### 2. Start the Frontend

In a separate terminal, from the root of the project:

```bash
npm install
npx prisma generate
# Fresh demo database only; back up existing data before schema changes.
npx prisma db push
npm run dev
```
> The application will be accessible at http://localhost:3000

## Backend Tests

From `backend` with its Python dependencies installed and mock mode configured, run `python -m pytest`. Do not run the prototype with real AWS credentials for a demo.

## API Documentation

- `GET /api/health` - Check backend health status.
- `GET /api/costs` - Run the scanners against the mock Moto environment and return wasted resources and summary metrics.
- `POST /api/scan` - Trigger a fresh mock scan (with simulated artificial delay).

## Future AWS Production Architecture

If deployed to a real production environment, the architecture would look like this:

1. **Frontend Hosting:** Next.js application hosted on AWS CloudFront / S3 or Vercel.
2. **API Gateway:** AWS API Gateway routes requests to Lambda.
3. **Compute:** AWS Lambda running FastAPI (via Mangum) or ECS/EKS.
4. **Permissions:** Boto3 assumes ReadOnlyAccess IAM Roles within target AWS Accounts via AWS Organizations.
5. **Data Source:** Live API queries to Cost Explorer, CloudWatch (for CPU metrics), and direct EC2/EBS APIs.
6. **Data Storage:** RDS or DynamoDB for persisting historical scan states and user metadata.

> **Note:** The recommended portfolio demo uses mocked infrastructure. Never commit real AWS credentials, environment secrets, or local databases.
