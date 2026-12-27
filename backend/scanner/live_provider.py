import boto3
import uuid
import datetime
from typing import List, Any
from models import ResourceModel
from .base import BaseScanner

class LiveAwsScanner(BaseScanner):
    def __init__(self, context: Any = None):
        self.context = context
        self._credentials = None

    def _get_credentials(self):
        if self._credentials:
            return self._credentials
            
        if not self.context or not self.context.role_arn:
            raise ValueError("No AWS Role ARN provided in tenant context")
            
        sts_client = boto3.client("sts", region_name="us-east-1")
        
        # In a real system, you might want to cache these credentials until expiration
        response = sts_client.assume_role(
            RoleArn=self.context.role_arn,
            RoleSessionName=f"CloudCostScan_{self.context.tenant_id}",
            ExternalId=self.context.external_id,
            DurationSeconds=900
        )
        self._credentials = response['Credentials']
        
        # Enforce GetCallerIdentity as Source of Truth
        test_sts = boto3.client(
            "sts",
            aws_access_key_id=self._credentials['AccessKeyId'],
            aws_secret_access_key=self._credentials['SecretAccessKey'],
            aws_session_token=self._credentials['SessionToken'],
            region_name="us-east-1"
        )
        identity = test_sts.get_caller_identity()
        actual_account_id = identity.get("Account")
        if actual_account_id != self.context.account_id:
            raise ValueError(f"CRITICAL: Scan account mismatch! Requested {self.context.account_id}, got {actual_account_id}")
        self._actual_account_id = actual_account_id
            
        return self._credentials

    def get_account_id(self) -> str:
        if not self._credentials:
            self._get_credentials()
        return getattr(self, "_actual_account_id", self.context.account_id)

    def _get_client(self, service_name: str, region: str = "us-east-1"):
        creds = self._get_credentials()
        return boto3.client(
            service_name,
            aws_access_key_id=creds['AccessKeyId'],
            aws_secret_access_key=creds['SecretAccessKey'],
            aws_session_token=creds['SessionToken'],
            region_name=region
        )

    def scan_ebs(self, region: str = "us-east-1") -> List[ResourceModel]:
        ec2 = self._get_client("ec2", region)
        paginator = ec2.get_paginator("describe_volumes")
        
        resources = []
        for page in paginator.paginate():
            for volume in page.get("Volumes", []):
                if volume["State"] == "available":
                    size = volume["Size"]
                    vol_type = volume["VolumeType"]
                    vol_id = volume["VolumeId"]
                    
                    price_map = {"gp3": 0.08, "gp2": 0.10, "io1": 0.125, "io2": 0.125, "st1": 0.045, "sc1": 0.015, "standard": 0.05}
                    wasted_cost = size * price_map.get(vol_type, 0.08)
                    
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
                        recommendation="Delete unused volume (Verify no upcoming mounts)"
                    ))
        return resources

    def scan_ec2(self, region: str = "us-east-1") -> List[ResourceModel]:
        ec2 = self._get_client("ec2", region)
        cloudwatch = self._get_client("cloudwatch", region)
        
        paginator = ec2.get_paginator("describe_instances")
        
        resources = []
        
        IDLE_THRESHOLD_PERCENT = 5.0
        DAYS_TO_CHECK = 7
        
        end_time = datetime.datetime.now(datetime.timezone.utc)
        start_time = end_time - datetime.timedelta(days=DAYS_TO_CHECK)

        for page in paginator.paginate():
            for reservation in page.get("Reservations", []):
                for instance in reservation.get("Instances", []):
                    if instance["State"]["Name"] != "running":
                        continue
                        
                    instance_id = instance["InstanceId"]
                    instance_type = instance["InstanceType"]
                    
                    name = "EC2 Instance"
                    for tag in instance.get("Tags", []):
                        if tag["Key"] == "Name":
                            name = tag["Value"]
                            break

                    try:
                        metrics = cloudwatch.get_metric_statistics(
                            Namespace="AWS/EC2",
                            MetricName="CPUUtilization",
                            Dimensions=[{"Name": "InstanceId", "Value": instance_id}],
                            StartTime=start_time,
                            EndTime=end_time,
                            Period=86400,
                            Statistics=["Maximum"]
                        )
                        
                        datapoints = metrics.get("Datapoints", [])
                        if not datapoints:
                            continue
                            
                        max_cpu = max(dp["Maximum"] for dp in datapoints)
                        
                        if max_cpu < IDLE_THRESHOLD_PERCENT:
                            pricing = {"t3.micro": 7.60, "t3.medium": 30.40, "t3.large": 54.72, "m5.large": 70.08}
                            wasted_cost = pricing.get(instance_type, 40.0)
                            
                            resources.append(ResourceModel(
                                id=str(uuid.uuid4()),
                                resourceId=instance_id,
                                type="EC2",
                                name=name,
                                region=region,
                                details=instance_type,
                                wastedCost=round(wasted_cost, 2),
                                severity="High",
                                recommendation=f"Stop or terminate instance (Max CPU {max_cpu:.1f}% over {DAYS_TO_CHECK} days)"
                            ))
                    except Exception:
                        pass
                        
        return resources

    def scan_eip(self, region: str = "us-east-1") -> List[ResourceModel]:
        ec2 = self._get_client("ec2", region)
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
