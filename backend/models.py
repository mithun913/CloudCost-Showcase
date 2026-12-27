from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

class ResourceModel(BaseModel):
    id: str
    resourceId: str
    type: str
    name: str
    region: str
    details: str
    sizeGb: Optional[int] = None
    wastedCost: float
    severity: str
    recommendation: str

class SummaryModel(BaseModel):
    totalWastedSpend: float
    monthlySavings: float
    annualSavings: float
    resourceCount: int
    anomalyCount: int

class ScanMetadataModel(BaseModel):
    lastScan: str
    resourcesAnalyzed: int
    durationMs: int
    mode: str
    accountId: str
    region: str

class CostResponseModel(BaseModel):
    resources: List[ResourceModel]
    summary: SummaryModel
    scan: ScanMetadataModel
