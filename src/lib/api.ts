import { OrphanedResource } from "./dashboard-data";

export interface ScanMetadata {
  lastScan: string;
  resourcesAnalyzed: number;
  durationMs: number;
  mode: "mock" | "live";
  accountId: string;
  region: string;
}

export interface SummaryData {
  totalWastedSpend: number;
  monthlySavings: number;
  annualSavings: number;
  resourceCount: number;
  anomalyCount: number;
}

export interface CostResponse {
  resources: OrphanedResource[];
  summary: SummaryData;
  scan: ScanMetadata;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function fetchCosts(): Promise<CostResponse> {
  const res = await fetch(`/api/aws/costs`, {
    cache: "no-store", // Prevent caching to always get fresh data for demo
  });
  if (!res.ok) {
    throw new Error("Failed to fetch cost data");
  }
  return res.json();
}

export async function triggerScan(): Promise<CostResponse> {
  const res = await fetch(`/api/aws/scan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    throw new Error("Failed to run scan");
  }
  return res.json();
}
