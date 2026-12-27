import pytest
from fastapi.testclient import TestClient
from main import app
import os

client = TestClient(app)

SECRET = "change-me-in-development"

def setup_module(module):
    os.environ["INTERNAL_API_SECRET"] = SECRET
    os.environ["AWS_MODE"] = "mock"
    os.environ["AWS_ACCESS_KEY_ID"] = "testing"
    os.environ["AWS_SECRET_ACCESS_KEY"] = "testing"
    os.environ["AWS_DEFAULT_REGION"] = "us-east-1"

def test_missing_internal_authentication():
    """Ensure that calling endpoints without the internal secret fails with 401"""
    response = client.get("/api/costs", headers={
        "X-Internal-Tenant-Id": "tenant_123",
        "X-Role-Arn": "arn:aws:iam::123:role/Test",
        "X-External-Id": "ext_123",
        "X-Account-Id": "123"
    })
    assert response.status_code == 401
    assert "Unauthorized service request" in response.json().get("detail", "")

def test_invalid_internal_authentication():
    """Ensure that calling endpoints with a wrong secret fails with 401"""
    response = client.get("/api/costs", headers={
        "X-Internal-Secret": "wrong_secret",
        "X-Internal-Tenant-Id": "tenant_123",
        "X-Role-Arn": "arn:aws:iam::123:role/Test",
        "X-External-Id": "ext_123",
        "X-Account-Id": "123"
    })
    assert response.status_code == 401
    assert "Unauthorized service request" in response.json().get("detail", "")

def test_direct_fastapi_access():
    """Ensure a direct access without headers or secret fails"""
    response = client.get("/api/costs")
    assert response.status_code == 401
    assert "Unauthorized service request" in response.json().get("detail", "")

def test_spoofed_internal_headers():
    """Ensure that even if internal headers exist, it fails if the secret is absent"""
    response = client.get("/api/costs", headers={
        "X-Internal-Tenant-Id": "tenant_123"
    })
    assert response.status_code == 401

def test_cross_tenant_access_backend():
    """Ensure FastAPI rejects requests that have a valid secret but are missing the Tenant ID"""
    response = client.get("/api/costs", headers={
        "X-Internal-Secret": SECRET,
        "X-Role-Arn": "arn:aws:iam::123:role/Test"
    })
    assert response.status_code == 401
    assert "Missing tenant context" in response.json().get("detail", "")

def test_valid_internal_authentication():
    """Ensure mock scan works when valid secret and tenant headers are provided"""
    from moto import mock_aws
    from mock_aws import setup_mock_aws_environment
    
    with mock_aws():
        setup_mock_aws_environment(region="us-east-1")
        response = client.get("/api/costs", headers={
            "X-Internal-Secret": SECRET,
            "X-Internal-Tenant-Id": "tenant_123",
            "X-Role-Arn": "arn:aws:iam::123:role/Test",
            "X-External-Id": "ext_123",
            "X-Account-Id": "123"
        })
        
        assert response.status_code == 200, response.json()
        assert "resources" in response.json()

def test_no_mutation_apis_in_scanner():
    """Static check to ensure mutation APIs are not used in LiveAwsScanner"""
    with open("scanner/live_provider.py", "r") as f:
        content = f.read()
        prohibited_terms = [
            ".delete_", ".create_", ".update_", ".modify_", 
            ".stop_instances", ".terminate_instances", ".release_address"
        ]
        for term in prohibited_terms:
            assert term not in content, f"Security Violation: Found prohibited mutation API '{term}' in scanner code"

def test_malicious_context_with_valid_secret():
    """Ensure that even with a valid secret, calling verification with invalid ARNs fails securely."""
    response = client.post("/api/aws/verify", headers={
        "X-Internal-Secret": SECRET,
        "X-Internal-Tenant-Id": "tenant_123"
    }, json={
        "roleArn": "arn:aws:iam::000000000000:role/BadRole",
        "externalId": "ext_123",
        "accountId": "123"  # Mismatch
    })
    # Since 000000000000 != 123, it should fail account matching
    assert response.status_code == 400
    assert "Account ID in Role ARN does not match" in response.json().get("detail", "")

def test_invalid_role_arn_format():
    response = client.post("/api/aws/verify", headers={
        "X-Internal-Secret": SECRET,
        "X-Internal-Tenant-Id": "tenant_123"
    }, json={
        "roleArn": "not-an-arn",
        "externalId": "ext_123",
        "accountId": "123"
    })
    assert response.status_code == 400
    assert "Invalid IAM Role ARN format" in response.json().get("detail", "")

def test_role_account_mismatch():
    response = client.post("/api/aws/verify", headers={
        "X-Internal-Secret": SECRET,
        "X-Internal-Tenant-Id": "tenant_123"
    }, json={
        "roleArn": "arn:aws:iam::111111111111:role/MyRole",
        "externalId": "ext_123",
        "accountId": "222222222222"
    })
    assert response.status_code == 400
    assert "Account ID in Role ARN does not match provided Account ID" in response.json().get("detail", "")

def test_external_id_negative_test():
    """Ensure that the backend rejects connections if the negative test succeeds."""
    # We will simulate a customer whose role doesn't require an ExternalId.
    # In Moto, assume_role does not enforce ExternalId unless specifically configured,
    # so by default it WILL succeed even with the invalid ExternalId, triggering our security failure.
    
    from moto import mock_aws
    from mock_aws import setup_mock_aws_environment
    
    # Enable live mode but catch it with Moto
    original = os.environ.get("AWS_MODE")
    os.environ["AWS_MODE"] = "live"
    
    with mock_aws():
        setup_mock_aws_environment(region="us-east-1")
        response = client.post("/api/aws/verify", headers={
            "X-Internal-Secret": SECRET,
            "X-Internal-Tenant-Id": "tenant_123"
        }, json={
            "roleArn": "arn:aws:iam::123456789012:role/MyRole",
            "externalId": "ext_123",
            "accountId": "123456789012"
        })
        # Moto lets the negative assume_role succeed because we didn't mock a strict IAM trust policy.
        # So our backend should catch this and raise a 400!
        assert response.status_code == 400
        assert "Customer role trust policy must require the correct sts:ExternalId" in response.json().get("detail", "")
        
    if original is not None:
        os.environ["AWS_MODE"] = original
    else:
        del os.environ["AWS_MODE"]

def test_scan_account_mismatch():
    """Ensure that GetCallerIdentity is the source of truth during scanning."""
    from scanner.live_provider import LiveAwsScanner
    from main import TenantContext
    
    context = TenantContext(
        tenant_id="123",
        role_arn="arn:aws:iam::123456789012:role/Test",
        external_id="ext",
        account_id="DIFFERENT_ACCOUNT"
    )
    scanner = LiveAwsScanner(context)
    
    from moto import mock_aws
    from mock_aws import setup_mock_aws_environment
    
    with mock_aws():
        setup_mock_aws_environment(region="us-east-1")
        # When assume_role is called, Moto returns credentials for 123456789012.
        # But context expected DIFFERENT_ACCOUNT.
        with pytest.raises(ValueError, match="CRITICAL: Scan account mismatch!"):
            scanner.get_account_id()
