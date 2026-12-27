import boto3
import uuid
from typing import List
from models import ResourceModel
from .base import BaseScanner

class MockScanner(BaseScanner):
    def __init__(self, context=None):
        self.context = context
        
    def scan_ebs(self, region: str = "us-east-1") -> List[ResourceModel]:
        ec2 = boto3.client("ec2", region_name=region)
        paginator = ec2.get_paginator("describe_volumes")
        
        resources = []
        for page in paginator.paginate():
            for volume in page.get("Volumes", []):
                if volume["State"] == "available":
                    size = volume["Size"]
                    vol_type = volume["VolumeType"]
                    vol_id = volume["VolumeId"]
                    
                    # Mock Pricing: $0.08/GB
                    wasted_cost = size * 0.08
                    
                    name = "Unattached EBS Volume"
                    for tag in volume.get("Tags", []):
                        if tag["Key"] == "Name":
                            name = tag["Value"]
                            break
                            
                    resources.append(ResourceModel(
                        id=str(uuid.uuid4()),
                        resourceId=vol_id,
                        type="EBS",
                        name=name,
                        region=region,
                        details=f"{size} GB {vol_type}",
                        sizeGb=size,
                        wastedCost=round(wasted_cost, 2),
                        severity="Medium" if wasted_cost < 20 else "High",
                        recommendation="Delete unused volume"
                    ))
        return resources

    def scan_ec2(self, region: str = "us-east-1") -> List[ResourceModel]:
        ec2 = boto3.client("ec2", region_name=region)
        paginator = ec2.get_paginator("describe_instances")
        
        resources = []
        for page in paginator.paginate():
            for reservation in page.get("Reservations", []):
                for instance in reservation.get("Instances", []):
                    is_idle = False
                    name = "Idle EC2 Instance"
                    
                    for tag in instance.get("Tags", []):
                        if tag["Key"] == "Utilization" and tag["Value"] == "Idle":
                            is_idle = True
                        if tag["Key"] == "Name":
                            name = tag["Value"]
                            
                    if is_idle and instance["State"]["Name"] == "running":
                        instance_type = instance["InstanceType"]
                        pricing = {"t3.micro": 7.60, "t3.medium": 30.40, "t3.large": 54.72}
                        wasted_cost = pricing.get(instance_type, 40.0)
                        
                        resources.append(ResourceModel(
                            id=str(uuid.uuid4()),
                            resourceId=instance["InstanceId"],
                            type="EC2",
                            name=name,
                            region=region,
                            details=instance_type,
                            wastedCost=round(wasted_cost, 2),
                            severity="High",
                            recommendation="Stop or terminate idle instance"
                        ))
        return resources

    def scan_eip(self, region: str = "us-east-1") -> List[ResourceModel]:
        ec2 = boto3.client("ec2", region_name=region)
        addresses = ec2.describe_addresses().get("Addresses", [])
        
        resources = []
        for address in addresses:
            if not address.get("InstanceId") and not address.get("NetworkInterfaceId"):
                public_ip = address.get("PublicIp", "Unknown IP")
                alloc_id = address.get("AllocationId", f"eipalloc-{str(uuid.uuid4())[:8]}")
                
                resources.append(ResourceModel(
                    id=str(uuid.uuid4()),
                    resourceId=alloc_id,
                    type="Elastic IP",
                    name="Unassociated EIP",
                    region=region,
                    details=public_ip,
                    wastedCost=3.65,
                    severity="Low",
                    recommendation="Release unassociated Elastic IP"
                ))
        return resources
