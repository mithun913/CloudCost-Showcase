from abc import ABC, abstractmethod
from typing import List
from models import ResourceModel

class BaseScanner(ABC):
    @abstractmethod
    def scan_ebs(self, region: str = "us-east-1") -> List[ResourceModel]:
        pass

    @abstractmethod
    def scan_ec2(self, region: str = "us-east-1") -> List[ResourceModel]:
        pass

    @abstractmethod
    def scan_eip(self, region: str = "us-east-1") -> List[ResourceModel]:
        pass

    def run_full_scan(self, region: str = "us-east-1") -> List[ResourceModel]:
        """Runs all scanners and aggregates the results."""
        resources = []
        resources.extend(self.scan_ebs(region))
        resources.extend(self.scan_ec2(region))
        resources.extend(self.scan_eip(region))
        
        # Sort by highest cost first
        resources.sort(key=lambda x: x.wastedCost, reverse=True)
        return resources
