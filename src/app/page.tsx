"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Activity,
  Cloud,
  Sparkles,
  Trash2,
  TrendingUp,
  Wand2,
  Zap,
  Download,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { MetricCard } from "@/components/dashboard/metric-card";
import { AnimatedCounter } from "@/components/dashboard/animated-counter";
import { CostChart } from "@/components/dashboard/cost-chart";
import { ResourceTable } from "@/components/dashboard/resource-table";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { ActivityFeed, type ActivityItem } from "@/components/dashboard/activity-feed";

import { fadeUp, staggerContainer } from "@/lib/dashboard-animations";
import { cn } from "@/lib/utils";
import {
  spendTrend,
  formatCurrency,
  type OrphanedResource,
} from "@/lib/dashboard-data";
import { fetchCosts, triggerScan, CostResponse } from "@/lib/api";

export default function Home() {
  const [data, setData] = React.useState<CostResponse | null>(null);
  const [originalData, setOriginalData] = React.useState<CostResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [scanning, setScanning] = React.useState(false);
  const [activities, setActivities] = React.useState<ActivityItem[]>([]);
  const [chartRange, setChartRange] = React.useState<7 | 30 | 90>(30);

  const loadData = async () => {
    try {
      const result = await fetchCosts();
      setData(result);
      setOriginalData(result);
    } catch (err) {
      toast.error("Failed to load dashboard data");
      setActivities((prev) => [
        { id: Date.now().toString(), type: "error", title: "Connection Error", description: "Failed to connect to backend", timestamp: new Date() },
        ...prev
      ]);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadData();
  }, []);

  const handleRunScan = async () => {
    setScanning(true);
    toast.info("Scanning AWS environment...");
    try {
      const result = await triggerScan();
      setData(result);
      setOriginalData(result);
      
      setActivities((prev) => [
        {
          id: Date.now().toString(),
          type: "scan",
          title: "Scan completed",
          description: `Analyzed ${result.scan.resourcesAnalyzed} resources in ${result.scan.durationMs}ms`,
          timestamp: new Date()
        },
        ...prev
      ]);

      if (result.summary.anomalyCount > 0) {
        setActivities((prev) => [
          {
            id: (Date.now() + 1).toString(),
            type: "anomaly",
            title: "Anomaly detected",
            description: `${result.summary.anomalyCount} cost spikes detected`,
            timestamp: new Date()
          },
          ...prev
        ]);
      }

      toast.success("Scan completed");
    } catch (err) {
      toast.error("Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const handleResetSimulation = () => {
    if (originalData) {
      setData(originalData);
      toast.success("Simulation reset to real AWS state");
    }
  };

  const handleCleanup = React.useCallback((resource: OrphanedResource) => {
    if (!data) return;
    
    // Optimistic UI update
    const cost = resource.wastedCost || resource.monthlyCost || 0;
    
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        resources: prev.resources.filter((r) => r.id !== resource.id),
        summary: {
          ...prev.summary,
          totalWastedSpend: prev.summary.totalWastedSpend - cost,
          monthlySavings: prev.summary.monthlySavings - cost,
          annualSavings: prev.summary.annualSavings - (cost * 12),
          resourceCount: prev.summary.resourceCount - 1,
        }
      };
    });

    setActivities((prev) => [
      {
        id: Date.now().toString(),
        type: "cleanup",
        title: "Cleanup simulated",
        description: `${resource.resourceId} · saving ${formatCurrency(cost, 2)}/mo`,
        timestamp: new Date()
      },
      ...prev
    ]);
  }, [data]);

  const handleExport = () => {
    if (!data || data.resources.length === 0) {
      toast.error("No resources to export");
      return;
    }
    
    const csvContent = [
      ["Resource ID", "Type", "Region", "Severity", "Wasted Cost/Mo", "Recommendation"].join(","),
      ...data.resources.map(r => 
        [r.resourceId, r.type, r.region, r.severity, r.wastedCost, r.recommendation].join(",")
      )
    ].join("\\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `cloud-cost-report-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Report exported");
  };

  const chartData = React.useMemo(() => {
    return spendTrend.slice(spendTrend.length - chartRange);
  }, [chartRange]);

  const currentMonthSpend = spendTrend.slice(-30).reduce((s, p) => s + p.spend, 0);
  const projectedMonthSpend = Math.round((currentMonthSpend / 30) * 30 * 1.03);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm shadow-indigo-500/30">
              <Cloud className="size-5" />
            </span>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight">
                  CloudCost
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  Optimizer
                </span>
              </div>
              <span className={cn("hidden text-[11px] font-medium sm:inline", data?.scan.mode === "live" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                {data?.scan.mode === "live" ? "● LIVE AWS — READ ONLY" : "● MOCK / DEMO"}
              </span>
            </div>
            {data && (
              <div className="hidden lg:flex items-center gap-2 ml-4">
                {data.scan.mode === "live" ? (
                  <>
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                      🔒 AWS READ ONLY
                    </Badge>
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold bg-muted/50">
                      ACC: {data.scan.accountId}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold bg-muted/50">
                      {data.scan.region}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] bg-muted/50">
                      Last scan: {new Date(data.scan.lastScan).toLocaleTimeString()}
                    </Badge>
                  </>
                ) : (
                  <>
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold bg-amber-500/10 text-amber-600 border-amber-500/20">
                      🧪 MOCK / DEMO
                    </Badge>
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold bg-muted/50">
                      AWS ACCOUNT CONNECTED: {data.scan.accountId}
                    </Badge>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button variant="default" size="sm" asChild className="hidden sm:inline-flex bg-indigo-600 hover:bg-indigo-700">
              <a href="/connect">{data ? "Manage AWS Connection" : "Connect AWS Account"}</a>
            </Button>
            {originalData && data !== originalData && (
              <Button variant="secondary" size="sm" onClick={handleResetSimulation} className="gap-2 text-rose-600 dark:text-rose-400 border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20">
                <Trash2 className="size-3.5" />
                <span className="hidden sm:inline">Reset Simulation</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleRunScan} disabled={scanning || loading} className="gap-2">
              <RefreshCw className={cn("size-3.5", scanning && "animate-spin")} />
              <span className="hidden sm:inline">Refresh AWS Data</span>
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={loading || !data} className="gap-2">
              <Download className="size-3.5" />
              <span className="hidden sm:inline">Export Report</span>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="space-y-6 sm:space-y-8"
          >
            {/* Hero metrics */}
            <motion.div
              variants={staggerContainer}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <MetricCard
                title="Current Month Spend"
                value={
                  <AnimatedCounter
                    value={currentMonthSpend}
                    prefix="$"
                  />
                }
                icon={<Cloud className="size-5" />}
                accentClassName="bg-primary"
                hint={
                  <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                    <TrendingUp className="size-3.5" />
                    8.2% above last month
                  </span>
                }
              />

              <MetricCard
                title="Projected Month-End"
                value={
                  <AnimatedCounter
                    value={projectedMonthSpend}
                    prefix="$"
                  />
                }
                icon={<TrendingUp className="size-5" />}
                accentClassName="bg-chart-5"
                hint={
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <TrendingUp className="size-3.5" />
                    3% run-rate growth
                  </span>
                }
              />

              <MetricCard
                title="Total Wasted Spend"
                value={
                  loading ? (
                    <div className="h-8 w-24 bg-muted animate-pulse rounded" />
                  ) : (
                    <AnimatedCounter
                      value={data?.summary.totalWastedSpend || 0}
                      prefix="$"
                      decimals={2}
                    />
                  )
                }
                icon={<Trash2 className="size-5" />}
                accentClassName="bg-chart-4"
                hint={
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Sparkles className="size-3.5" />
                    {data ? `${data.summary.resourceCount} resources detected` : "Loading..."}
                  </span>
                }
              />

              <MetricCard
                title="Active Anomalies"
                value={
                  loading ? (
                    <div className="h-8 w-12 bg-muted animate-pulse rounded" />
                  ) : (
                    <AnimatedCounter value={data?.summary.anomalyCount || 0} />
                  )
                }
                icon={<Activity className="size-5" />}
                accentClassName="bg-chart-3"
                hint={
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Activity className="size-3.5" />
                    Spend spikes detected
                  </span>
                }
              />
            </motion.div>

            {/* Simulation Warning Banner */}
            {!loading && data && (
              <motion.div variants={fadeUp} className="flex items-center gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
                <Wand2 className="size-5 shrink-0" />
                <span className="font-medium">
                  <strong>SIMULATION MODE</strong> — No AWS resources will be modified. All cleanup actions affect local projected state only.
                </span>
              </motion.div>
            )}

            {/* Simulation Summary */}
            {!loading && data && originalData && (
              <motion.div variants={fadeUp} className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                 <div className="lg:col-span-3 grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl border border-border bg-card p-5">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Real Waste</span>
                      <span className="text-base font-semibold">{formatCurrency(originalData.summary.totalWastedSpend, 2)}</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Simulated Waste</span>
                      <span className="text-base font-semibold">{formatCurrency(data.summary.totalWastedSpend, 2)}</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Changes</span>
                      <span className="text-base font-semibold text-indigo-500">{originalData.resources.length - data.resources.length} actions</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Potential Savings</span>
                      <span className="text-base font-bold text-emerald-500">{formatCurrency(originalData.summary.totalWastedSpend - data.summary.totalWastedSpend, 2)}/mo</span>
                    </div>
                 </div>
                 
                 <div className="lg:col-span-2 flex flex-col justify-center items-center rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 text-center">
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 uppercase tracking-wider font-bold mb-1">Potential Annual Savings</span>
                    <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
                      {formatCurrency((originalData.summary.totalWastedSpend - data.summary.totalWastedSpend) * 12, 2)}
                    </span>
                 </div>
              </motion.div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 sm:gap-8">
              <div className="xl:col-span-2 space-y-6 sm:space-y-8">
                {/* Spending trend chart */}
                <motion.div variants={fadeUp}>
                  <Card className="overflow-hidden border-border/60">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <div className="space-y-1">
                        <CardTitle className="text-base">Cost Overview</CardTitle>
                        <CardDescription>
                          Daily AWS spend vs. budget
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        {[7, 30, 90].map((days) => (
                          <Button
                            key={days}
                            variant={chartRange === days ? "secondary" : "ghost"}
                            size="sm"
                            className="h-7 text-xs px-2"
                            onClick={() => setChartRange(days as 7 | 30 | 90)}
                          >
                            {days}D
                          </Button>
                        ))}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <CostChart data={chartData} />
                    </CardContent>
                  </Card>
                </motion.div>

                {/* Resource optimizer */}
                <motion.div variants={fadeUp}>
                  <Card className="overflow-hidden border-border/60">
                    <CardHeader>
                      <CardTitle className="text-base">Savings Opportunities</CardTitle>
                      <CardDescription>
                        Orphaned &amp; idle resources that are safe to clean up
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-0 pb-0">
                      {loading ? (
                        <div className="p-8 flex justify-center items-center">
                          <Activity className="size-6 text-muted-foreground animate-pulse" />
                        </div>
                      ) : (
                        <ResourceTable
                          resources={data?.resources || []}
                          onCleanup={handleCleanup}
                        />
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* Sidebar */}
              <div className="space-y-6 sm:space-y-8">
                {/* Activity Feed */}
                <motion.div variants={fadeUp}>
                  <ActivityFeed activities={activities} />
                </motion.div>

                {/* Scan Metadata */}
                {!loading && data && (
                  <motion.div variants={fadeUp}>
                    <Card className="border-border/60">
                      <CardHeader>
                        <CardTitle className="text-base">Scan Metadata</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Resources Analyzed</span>
                            <span className="font-medium">{data.scan.resourcesAnalyzed}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Regions Scanned</span>
                            <span className="font-medium">us-east-1</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Duration</span>
                            <span className="font-medium">{(data.scan.durationMs / 1000).toFixed(2)}s</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </div>
            </div>

          </motion.div>
        </div>
      </main>

      <footer className="mt-auto border-t border-border/60 bg-background/60">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <span>
            © {new Date().getFullYear()} CloudCost Optimizer · Mocked AWS Infrastructure
          </span>
          <span className="inline-flex items-center gap-1.5">
            Built with Next.js · FastAPI · Boto3 · Moto · Tailwind · shadcn/ui
          </span>
        </div>
      </footer>
    </>
  );
}
