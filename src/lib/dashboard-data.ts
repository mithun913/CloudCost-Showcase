/**
 * Cloud Cost Optimizer — shared domain types & mock data.
 *
 * Centralized so the chart, table, and hero metrics all stay in sync.
 * Swap these with real AWS Cost Explorer / CloudWatch data later.
 */

export type ResourceType =
  | "EBS Volume"
  | "EC2 Instance"
  | "Elastic IP"
  | "RDS Snapshot"
  | "NAT Gateway"
  | "Load Balancer";

export type ResourceStatus =
  | "Unattached"
  | "Idle"
  | "Unassociated"
  | "Stopped"
  | "Orphaned";

export type Severity = "low" | "medium" | "high";

export interface OrphanedResource {
  id: string;
  resourceId: string;
  type: string;
  name: string;
  region: string;
  details?: string;
  sizeGb?: number | null;
  wastedCost: number;
  severity: string;
  recommendation?: string;
  
  // Keep these for backward compatibility in some components if needed
  status?: string;
  monthlyCost?: number;
  idleDays?: number;
}

export interface SpendPoint {
  /** Short label, e.g. "Nov 01" */
  date: string;
  /** Actual spend for that day (USD) */
  spend: number;
  /** Budgeted / forecast baseline for that day (USD) */
  budget: number;
}

/* -------------------------------------------------------------------------- */
/*  Spending trend — last 30 days                                              */
/* -------------------------------------------------------------------------- */

const DAYS = 90;
const START_SPEND = 1850;
const BASE_BUDGET = 2400;

function buildSpendTrend(): SpendPoint[] {
  const points: SpendPoint[] = [];
  const today = new Date();
  // Deterministic pseudo-randomness so the chart is stable across renders.
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
    });

    // Gentle upward drift with weekday oscillation + a couple of anomaly spikes.
    const drift = (DAYS - i) * 14;
    const weekday = d.getDay();
    const weekendDip = weekday === 0 || weekday === 6 ? -260 : 0;
    const noise = (rand() - 0.5) * 220;
    // Two anomaly days around the 12th and 24th (counting back).
    const anomaly = i === 12 ? 640 : i === 4 ? 520 : 0;

    const spend = Math.round(
      START_SPEND + drift + weekendDip + noise + anomaly,
    );
    const budget = Math.round(BASE_BUDGET + (rand() - 0.5) * 60);

    points.push({ date: label, spend, budget });
  }
  return points;
}

export const spendTrend: SpendPoint[] = buildSpendTrend();

/** Sum of the last 30 days of actual spend. */
export const currentMonthSpend = spendTrend.reduce((s, p) => s + p.spend, 0);

/** Simple linear projection: current run-rate × 1.03 trend factor. */
export const projectedMonthSpend = Math.round(
  (currentMonthSpend / DAYS) * DAYS * 1.03,
);

/** Number of anomaly spikes detected in the window. */
export const activeAnomalies = spendTrend.filter((p) => p.spend > p.budget + 450)
  .length;

/* -------------------------------------------------------------------------- */
/*  Orphaned / idle resources                                                  */
/* -------------------------------------------------------------------------- */

export const initialResources: OrphanedResource[] = [
  {
    id: "r-1",
    resourceId: "vol-0a1b2c4d5e6f7g8h9",
    type: "EBS Volume",
    region: "us-east-1",
    status: "Unattached",
    monthlyCost: 128.4,
    idleDays: 41,
    severity: "high",
  },
  {
    id: "r-2",
    resourceId: "i-0fedcba9876543210",
    type: "EC2 Instance",
    region: "us-west-2",
    status: "Idle",
    monthlyCost: 312.75,
    idleDays: 18,
    severity: "medium",
  },
  {
    id: "r-3",
    resourceId: "eipalloc-0abc123def456789",
    type: "Elastic IP",
    region: "eu-west-1",
    status: "Unassociated",
    monthlyCost: 36.5,
    idleDays: 67,
    severity: "low",
  },
  {
    id: "r-4",
    resourceId: "snap-0f1e2d3c4b5a6978",
    type: "RDS Snapshot",
    region: "ap-south-1",
    status: "Orphaned",
    monthlyCost: 54.2,
    idleDays: 92,
    severity: "medium",
  },
  {
    id: "r-5",
    resourceId: "vol-0z9y8x7w6v5u4t3s2",
    type: "EBS Volume",
    region: "us-east-1",
    status: "Unattached",
    monthlyCost: 96.0,
    idleDays: 33,
    severity: "medium",
  },
  {
    id: "r-6",
    resourceId: "nat-0a1b2c3d4e5f6g7h8",
    type: "NAT Gateway",
    region: "us-west-2",
    status: "Idle",
    monthlyCost: 162.3,
    idleDays: 27,
    severity: "high",
  },
  {
    id: "r-7",
    resourceId: "i-0123456789abcdef0",
    type: "EC2 Instance",
    region: "eu-central-1",
    status: "Stopped",
    monthlyCost: 248.9,
    idleDays: 12,
    severity: "medium",
  },
  {
    id: "r-8",
    resourceId: "eipalloc-0987654321fedcba",
    type: "Elastic IP",
    region: "us-east-1",
    status: "Unassociated",
    monthlyCost: 36.5,
    idleDays: 54,
    severity: "low",
  },
];

/** Total wasted spend = sum of orphaned-resource monthly costs. */
export const totalWastedSpend = initialResources.reduce(
  (sum, r) => sum + r.monthlyCost,
  0,
);

/** Human-readable currency formatter. */
export function formatCurrency(value: number, fractionDigits = 0): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}
