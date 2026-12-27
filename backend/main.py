from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone
from contextlib import asynccontextmanager
import time

from models import CostResponseModel, SummaryModel, ScanMetadataModel
from scanner import get_scanner
from mock_aws import setup_mock_aws_environment
from moto import mock_aws
import os
from dotenv import load_dotenv

# Load .env file automatically
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

import boto3
import secrets
import re

# Validate AWS_MODE globally on startup
mode_raw = os.environ.get("AWS_MODE")
if mode_raw is not None and mode_raw.lower() not in ["mock", "live"]:
    raise ValueError("Invalid AWS_MODE. Expected 'mock' or 'live'.")

# Global state to keep the moto environment alive during the server runtime
mock_env = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    api_secret = os.environ.get("INTERNAL_API_SECRET")
    if not api_secret or api_secret == "change-me-in-development":
        raise RuntimeError("INTERNAL_API_SECRET is missing or set to the default insecure value.")
        
    global mock_env
    mode = os.environ.get("AWS_MODE", "mock").lower()
    if mode == "mock" and os.environ.get("TESTING") != "1":
        mock_env = mock_aws()
        mock_env.start()
        setup_mock_aws_environment(region="us-east-1")
    yield
    if mock_env:
        mock_env.stop()

app = FastAPI(title="Cloud Cost Optimizer API", lifespan=lifespan)

# Setup CORS for the Next.js frontend
frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from fastapi import Header, Depends
from typing import Optional
from pydantic import BaseModel

class TenantContext(BaseModel):
    tenant_id: str
    role_arn: str
    external_id: str
    account_id: str

def get_tenant_context(
    x_internal_secret: Optional[str] = Header(None, alias="X-Internal-Secret"),
    x_internal_tenant_id: Optional[str] = Header(None, alias="X-Internal-Tenant-Id"),
    x_role_arn: Optional[str] = Header(None, alias="X-Role-Arn"),
    x_external_id: Optional[str] = Header(None, alias="X-External-Id"),
    x_account_id: Optional[str] = Header(None, alias="X-Account-Id"),
) -> TenantContext:
    expected_secret = os.environ.get("INTERNAL_API_SECRET", "")
    if not x_internal_secret or not secrets.compare_digest(x_internal_secret, expected_secret):
        raise HTTPException(status_code=401, detail="Unauthorized service request")

    if not x_internal_tenant_id:
        raise HTTPException(status_code=401, detail="Missing tenant context")
    
    return TenantContext(
        tenant_id=x_internal_tenant_id,
        role_arn=x_role_arn or "",
        external_id=x_external_id or "",
        account_id=x_account_id or "",
    )


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "cloud-cost-optimizer"
    }

@app.get("/api/costs", response_model=CostResponseModel)
def get_costs(context: TenantContext = Depends(get_tenant_context)):
    try:
        start_time = time.time()
        
        scanner = get_scanner(context)
        resources = scanner.run_full_scan(region="us-east-1")
        
        duration_ms = int((time.time() - start_time) * 1000)
        
        total_wasted = sum(r.wastedCost for r in resources)
        
        # Simple Anomaly detection logic
        anomaly_count = 0
        if total_wasted > 100:
            anomaly_count += 1
        if total_wasted > 200:
            anomaly_count += 1
            
        summary = SummaryModel(
            totalWastedSpend=round(total_wasted, 2),
            monthlySavings=round(total_wasted, 2),
            annualSavings=round(total_wasted * 12, 2),
            resourceCount=len(resources),
            anomalyCount=anomaly_count
        )
        
        mode = os.environ.get("AWS_MODE", "mock").lower()
        
        scan_meta = ScanMetadataModel(
            lastScan=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            resourcesAnalyzed=len(resources) + 5,
            durationMs=duration_ms,
            mode=mode,
            accountId=scanner.get_account_id() if hasattr(scanner, "get_account_id") else context.account_id,
            region="us-east-1"
        )
        
        return CostResponseModel(
            resources=resources,
            summary=summary,
            scan=scan_meta
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/scan", response_model=CostResponseModel)
def run_scan(context: TenantContext = Depends(get_tenant_context)):
    # In a real app, this might trigger an async job.
    time.sleep(1.2)
    return get_costs(context)

class VerifyRequest(BaseModel):
    roleArn: str
    externalId: str
    accountId: str

@app.post("/api/aws/verify")
def verify_connection(req: VerifyRequest, context: TenantContext = Depends(get_tenant_context)):
    arn_pattern = r"^arn:aws:iam::(\d{12}):role/.*$"
    match = re.match(arn_pattern, req.roleArn)
    if not match:
        raise HTTPException(status_code=400, detail="Invalid IAM Role ARN format")
        
    extracted_account_id = match.group(1)
    if extracted_account_id != req.accountId:
        raise HTTPException(status_code=400, detail="Account ID in Role ARN does not match provided Account ID")

    mode = os.environ.get("AWS_MODE", "mock").lower()
    if mode == "mock":
        return {"status": "ok"}
        
    try:
        sts_client = boto3.client("sts", region_name="us-east-1")
        
        # 1. Negative Test: Attempt to assume with an intentionally invalid ExternalId
        # If this succeeds, the customer failed to configure the ExternalId condition in their trust policy.
        negative_test_failed = False
        try:
            sts_client.assume_role(
                RoleArn=req.roleArn,
                RoleSessionName="CloudCostNegativeTest",
                ExternalId="INVALID_TEST_" + req.externalId,
                DurationSeconds=900
            )
            # If we reach here, the negative test succeeded, which is a security failure!
        except Exception as e:
            if "AccessDenied" in str(e):
                negative_test_failed = True
            else:
                raise HTTPException(status_code=400, detail=f"Unexpected error during negative verification: {str(e)}")
                
        if not negative_test_failed:
            raise HTTPException(
                status_code=400, 
                detail="Security validation failed: Customer role trust policy must require the correct sts:ExternalId condition."
            )
            
        # 2. Positive Test: Assume with correct ExternalId
        response = sts_client.assume_role(
            RoleArn=req.roleArn,
            RoleSessionName="CloudCostVerification",
            ExternalId=req.externalId,
            DurationSeconds=900
        )
        creds = response['Credentials']
        # Do a read-only test call
        test_sts = boto3.client(
            "sts",
            aws_access_key_id=creds['AccessKeyId'],
            aws_secret_access_key=creds['SecretAccessKey'],
            aws_session_token=creds['SessionToken'],
            region_name="us-east-1"
        )
        identity = test_sts.get_caller_identity()
        if identity.get("Account") != req.accountId:
            raise HTTPException(status_code=400, detail="Account ID mismatch")
            
        return {"status": "ok", "account_id": identity.get("Account")}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Verification failed: {str(e)}")
