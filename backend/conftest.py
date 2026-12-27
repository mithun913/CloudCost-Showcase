import os
import pytest

# Ensure main.py doesn't start the global mock_aws environment during tests
os.environ["TESTING"] = "1"
# Ensure tests use mock provider by default
os.environ["AWS_MODE"] = "mock"
