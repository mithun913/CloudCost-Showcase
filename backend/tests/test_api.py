from fastapi.testclient import TestClient
from main import app
import main
import pytest
from models import ResourceModel

@pytest.fixture(autouse=True)
def mock_scanner(monkeypatch):
    class FakeScanner:
        def run_full_scan(self, region="us-east-1"):
            return [
                ResourceModel(
                    id="123",
                    resourceId="vol-123",
                    type="EBS",
                    name="Mock Vol",
                    region=region,
                    details="100 GB",
                    sizeGb=100,
                    wastedCost=8.0,
                    severity="Medium",
                    recommendation="Delete"
                )
            ]
            
    def fake_get_scanner():
        return FakeScanner()
        
    monkeypatch.setattr(main, "get_scanner", fake_get_scanner)

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "cloud-cost-optimizer"}

def test_get_costs():
    response = client.get("/api/costs")
    assert response.status_code == 200
    data = response.json()
    assert "resources" in data
    assert "summary" in data
    assert "scan" in data
    assert data["summary"]["resourceCount"] > 0
    assert len(data["resources"]) > 0

def test_run_scan():
    response = client.post("/api/scan")
    assert response.status_code == 200
    data = response.json()
    assert "resources" in data
    assert len(data["resources"]) > 0
