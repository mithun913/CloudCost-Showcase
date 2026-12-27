# CloudCost Security Architecture

> **Prototype disclaimer:** This public showcase is for local mock-mode evaluation only. Its demo sign-in does not verify passwords and must not be treated as production authentication. The following sections describe intended architectural controls and experimental cloud access, not audited production security. Do not connect real AWS accounts or publicly deploy this prototype without implementing and reviewing real authentication and authorization.

CloudCost is designed as a secure, multi-tenant SaaS application adhering to strict security and privacy standards. Customer safety is a primary product requirement.

## 1. AWS Access Security (Read-Only Guarantee)

CloudCost requires read-only access to a customer's AWS environment.
**CloudCost never asks for or stores AWS root credentials, long-lived access keys, or secret keys.**

The application exclusively uses the **AWS STS AssumeRole** architecture:
1. The customer creates a cross-account IAM role in their environment with `ReadOnlyAccess` (or scoped equivalent).
2. The customer provides the Role ARN to CloudCost.
3. CloudCost generates a cryptographically secure, unique `ExternalId` for that tenant.
4. When performing an infrastructure scan, the CloudCost backend temporarily assumes the role using the `ExternalId`.
5. The scanning engine exclusively uses `Describe*`, `Get*`, and `List*` AWS APIs.

**Mutation Prohibition:** The backend architecture strictly prohibits AWS mutation APIs (`Create*`, `Delete*`, `Modify*`, `Stop*`, `Terminate*`, etc.). All optimization "actions" in the CloudCost UI are simulations that modify a localized data projection, never the live infrastructure.

## 2. Authentication, Tenant Isolation & Service Identity

- **Authentication:** Frontend user authentication is handled via NextAuth (OIDC/JWT). Passwords are not stored in plaintext.
- **Tenant Context:** Every authenticated session is bound to a `Tenant ID`.
- **Backend Authorization & Proxy:** The frontend does not communicate directly with the core simulation engine. Instead, it securely calls Next.js API Routes.
- **Internal Service Authentication:** The Next.js API acts as an authenticated proxy. It authenticates itself to the internal FastAPI engine using a strictly server-side shared secret (`INTERNAL_API_SECRET` via the `X-Internal-Secret` header). Requests missing this secret or directly spoofing headers from the browser or an external client are immediately rejected with a `401 Unauthorized`.
- **Data Isolation:** Next.js extracts the trusted `Tenant ID` from the server-side session, retrieves the tenant's `Role ARN` and `ExternalId` from the isolated database, and forwards the request to FastAPI. A user cannot query, assume, or access connections belonging to another tenant.

## 3. Confused Deputy Protection

CloudCost automatically generates a unique `ExternalId` for every AWS connection. This ID is unpredictable and is never derived from identifiable information like email or AWS Account ID. Customers must configure their cross-account IAM role trust policy to require this exact `ExternalId`. This entirely mitigates the confused deputy problem.

## 4. Ephemeral Credentials & Data Privacy

- **Ephemeral Credentials:** The STS temporary credentials acquired during a scan are held in memory only for the duration of the scan request (typically < 5 seconds) and are then discarded. They are never logged or stored.
- **Data Minimization:** CloudCost only queries AWS *metadata* (e.g., resource types, utilization metrics, sizes) required for cost estimation. It never reads customer application data, S3 object contents, or database rows.

## 5. Security Failure Principle

CloudCost follows a strict "Fail Closed" design:
- Invalid authentication → deny
- Cross-tenant access attempt → deny
- STS AssumeRole failure → deny (safe error)
- Missing ExternalId → deny

## 4. Temporary Credential Duration

CloudCost actively requests temporary credentials with `DurationSeconds=900`. This is the AWS **minimum** possible session duration. This ensures that even if credentials were theoretically leaked, they would expire and become useless within 15 minutes. The backend never increases this duration.

## 5. Trust Relationships and CloudCost Principal

Customers connecting to CloudCost must create an IAM Role. **CloudCost will NEVER ask for long-lived AWS IAM User access keys, secret keys, or root credentials.**

The customer's IAM Role must define the following Trust Policy:
1. **Principal:** The role must explicitly trust CloudCost's backend AWS identity (e.g., `arn:aws:iam::[CLOUDCOST_ACCOUNT_ID]:role/CloudCostScannerRole`).
2. **External ID Condition:** The role must enforce the `sts:ExternalId` condition, requiring it to match the cryptographically secure random ExternalId assigned by CloudCost for that specific tenant connection. 

If the customer fails to enforce the `sts:ExternalId` condition, CloudCost's negative security validation test will actively detect this and **reject the connection**.

## Responsible Disclosure
If you find a security vulnerability, please report it privately to our security team.

## Production Architecture Recommendation

In a production environment, CloudCost must follow a defense-in-depth architecture:
1. **Network Isolation:** The FastAPI backend should be placed in a private subnet/VPC that is not directly accessible from the public internet.
2. **Gateway Proxying:** All public traffic routes through Next.js or an API Gateway, which authenticates the user.
3. **Internal Authentication:** The Next.js API authenticates itself to the private FastAPI service using the `INTERNAL_API_SECRET`.
This ensures that even if an attacker attempts to bypass Next.js, they cannot reach FastAPI due to the network boundary, and any internal compromised actor cannot utilize FastAPI without the secret.

### HTTPS / TLS Transport Security
In production, Next.js → FastAPI communication **must use HTTPS/TLS** unless the services communicate over a trusted, isolated private network interface (e.g., intra-VPC or Kubernetes cluster networking). Never send `INTERNAL_API_SECRET` over plaintext public HTTP.

### Secret Management and Rotation
The `INTERNAL_API_SECRET` must:
- Never be stored in source control (keep it in `.env` ignored by Git, or use a secrets manager).
- Never be exposed to the browser or logged.
- Be rotated regularly. Rotation can be performed with zero downtime if the backend supports accepting a list of valid secrets during the transition period.
