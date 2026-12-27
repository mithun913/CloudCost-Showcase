from moto import mock_aws
import pytest
from scanner import get_scanner
from mock_aws import setup_mock_aws_environment

@pytest.fixture(autouse=True)
def aws_env():
    with mock_aws():
        setup_mock_aws_environment(region="us-east-1")
        yield

def test_scan_ebs(aws_env):
    scanner = get_scanner()
    resources = scanner.scan_ebs(region="us-east-1")
    # Should detect the 2 unattached volumes (120GB and 50GB) created in setup_mock_aws_environment
    assert len(resources) == 2
    for r in resources:
        assert r.type == "EBS"
        assert "Unattached" in r.name or r.name == "Old-DB-Backup"

def test_scan_ec2(aws_env):
    scanner = get_scanner()
    resources = scanner.scan_ec2(region="us-east-1")
    # Should detect 1 idle instance
    assert len(resources) == 1
    assert resources[0].type == "EC2"
    assert resources[0].name == "Forgotten-Test-Env"

def test_scan_eip(aws_env):
    scanner = get_scanner()
    resources = scanner.scan_eip(region="us-east-1")
    # Should detect 1 unassociated EIP
    assert len(resources) == 1
    assert resources[0].type == "Elastic IP"

def test_full_scan(aws_env):
    scanner = get_scanner()
    resources = scanner.run_full_scan(region="us-east-1")
    # Total = 2 (EBS) + 1 (EC2) + 1 (EIP) = 4 resources
    assert len(resources) == 4

def test_provider_selection(monkeypatch):
    from scanner.live_provider import LiveAwsScanner
    from scanner.mock_provider import MockScanner
    import os
    
    monkeypatch.setenv("AWS_MODE", "mock")
    assert isinstance(get_scanner(), MockScanner)
    
    monkeypatch.setenv("AWS_MODE", "live")
    assert isinstance(get_scanner(), LiveAwsScanner)

def test_live_scanner_read_only():
    from scanner.live_provider import LiveAwsScanner
    import inspect
    
    scanner = LiveAwsScanner()
    methods = [m[0] for m in inspect.getmembers(scanner, predicate=inspect.ismethod)]
    
    # Verify no mutating methods were added to the LiveAwsScanner abstraction
    mutating_keywords = ["delete", "terminate", "stop", "release", "modify", "update"]
    for method in methods:
        for keyword in mutating_keywords:
            assert keyword not in method.lower(), f"Security Violation: Mutating method '{method}' found in LiveAwsScanner!"
