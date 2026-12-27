import os
from .base import BaseScanner
from .mock_provider import MockScanner
from .live_provider import LiveAwsScanner
from typing import Optional, Any

def get_scanner(context: Optional[Any] = None) -> BaseScanner:
    mode_raw = os.environ.get("AWS_MODE")
    if mode_raw is not None and mode_raw.lower() not in ["mock", "live"]:
        raise ValueError("Invalid AWS_MODE. Expected 'mock' or 'live'.")
        
    mode = (mode_raw or "mock").lower()
    if mode == "live":
        return LiveAwsScanner(context)
    return MockScanner()
