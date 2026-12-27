import boto3
from moto import mock_aws

@mock_aws
def setup_mock_aws_environment(region="us-east-1"):
    """
    Creates a simulated AWS environment with mocked resources
    for testing the Cloud Cost Optimizer.
    """
    
    # 1. Setup EC2 client
    ec2 = boto3.client("ec2", region_name=region)
    
    # Setup VPC and Subnet for instances
    vpc = ec2.create_vpc(CidrBlock="10.0.0.0/16")
    vpc_id = vpc["Vpc"]["VpcId"]
    subnet = ec2.create_subnet(VpcId=vpc_id, CidrBlock="10.0.1.0/24")
    subnet_id = subnet["Subnet"]["SubnetId"]

    # 2. Create Mock EC2 Instances
    # Active Instance
    ec2.run_instances(
        ImageId="ami-12c6146b", 
        MinCount=1, 
        MaxCount=1, 
        InstanceType="t3.medium",
        SubnetId=subnet_id,
        TagSpecifications=[
            {
                'ResourceType': 'instance',
                'Tags': [{'Key': 'Name', 'Value': 'Production-Web'}, {'Key': 'Utilization', 'Value': 'High'}]
            }
        ]
    )
    
    # Idle Instance (Our target for optimization)
    ec2.run_instances(
        ImageId="ami-12c6146b", 
        MinCount=1, 
        MaxCount=1, 
        InstanceType="t3.large",
        SubnetId=subnet_id,
        TagSpecifications=[
            {
                'ResourceType': 'instance',
                'Tags': [{'Key': 'Name', 'Value': 'Forgotten-Test-Env'}, {'Key': 'Utilization', 'Value': 'Idle'}]
            }
        ]
    )

    # 3. Create Mock EBS Volumes
    # Unattached Volumes
    ec2.create_volume(
        AvailabilityZone=f"{region}a",
        Size=120,
        VolumeType="gp3",
        TagSpecifications=[
            {'ResourceType': 'volume', 'Tags': [{'Key': 'Name', 'Value': 'Old-DB-Backup'}]}
        ]
    )
    ec2.create_volume(
        AvailabilityZone=f"{region}a",
        Size=50,
        VolumeType="gp2"
    )
    
    # Attached Volume
    # We create an instance to attach it to
    res = ec2.run_instances(
        ImageId="ami-12c6146b", 
        MinCount=1, 
        MaxCount=1, 
        InstanceType="t2.micro",
        SubnetId=subnet_id
    )
    inst_id = res["Instances"][0]["InstanceId"]
    vol = ec2.create_volume(
        AvailabilityZone=f"{region}a",
        Size=30,
        VolumeType="gp2"
    )
    ec2.attach_volume(
        VolumeId=vol["VolumeId"],
        InstanceId=inst_id,
        Device="/dev/sdf"
    )

    # 4. Create Mock Elastic IPs
    # Associated IP
    alloc_assoc = ec2.allocate_address(Domain='vpc')
    ec2.associate_address(
        InstanceId=inst_id,
        AllocationId=alloc_assoc['AllocationId']
    )
    
    # Unassociated IP (Our target for optimization)
    alloc_unassoc = ec2.allocate_address(Domain='vpc')
    
    print(f"Mock AWS Environment setup complete in region {region}.")
