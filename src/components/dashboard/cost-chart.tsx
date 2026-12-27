"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type { SpendPoint } from "@/lib/dashboard-data";
import { formatCurrency } from "@/lib/dashboard-data";
import { fade } from "@/lib/dashboard-animations";
import { cn } from "@/lib/utils";

export interface CostChartProps {
  data: SpendPoint[];
  className?: string;
}

/* -------------------------------------------------------------------------- */
/*  Custom tooltip                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Minimal, safe tooltip prop shape. Recharts injects `active`, `payload` and
 * `label` at runtime via cloneElement — we keep these optional so an unmounted
 * state (undefined payload) renders nothing instead of crashing.
 */
interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    dataKey?: string | number;
    color?: string;
  }>;
  label?: string | number;
  isDark: boolean;
}

function ChartTooltip({
  active,
  payload,
  label,
  isDark,
}: ChartTooltipProps): React.JSX.Element | null {
  if (!active || !payload || payload.length === 0) return null;

  const bg = isDark ? "#1e293b" : "#ffffff";
  const border = isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0";
  const text = isDark ? "#e2e8f0" : "#0f172a";
  const muted = isDark ? "#94a3b8" : "#64748b";

  const spendEntry = payload.find((p) => p.dataKey === "spend");
  const budgetEntry = payload.find((p) => p.dataKey === "budget");
  const spend = typeof spendEntry?.value === "number" ? spendEntry.value : 0;
  const budget =
    typeof budgetEntry?.value === "number" ? budgetEntry.value : 0;
  const delta = spend - budget;

  const dotSpend = isDark ? "#818cf8" : "#4f46e5";
  const dotBudget = isDark ? "#475569" : "#94a3b8";

  const deltaColor = delta > 0 ? "#fb7185" : "#34d399";
  const deltaLabel =
    delta > 0
      ? `Over budget by ${formatCurrency(delta, 0)}`
      : `Under budget by ${formatCurrency(Math.abs(delta), 0)}`;

  return (
    <div
      style={{
        background: bg,
        border: `1px solid ${border}`,
        borderRadius: 12,
        padding: "12px 14px",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        boxShadow: "0 10px 30px rgba(2, 6, 23, 0.35)",
        minWidth: 184,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: muted,
          letterSpacing: "0.02em",
          marginBottom: 8,
        }}
      >
        {label}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: dotSpend,
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <span style={{ color: muted, fontSize: 12, flex: 1 }}>Spend</span>
          <span
            style={{
              color: text,
              fontSize: 13,
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatCurrency(spend, 0)}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: dotBudget,
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <span style={{ color: muted, fontSize: 12, flex: 1 }}>Budget</span>
          <span
            style={{
              color: text,
              fontSize: 13,
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatCurrency(budget, 0)}
          </span>
        </div>
      </div>

      <div
        style={{
          marginTop: 8,
          paddingTop: 8,
          borderTop: `1px solid ${border}`,
          fontSize: 11,
          fontWeight: 500,
          color: deltaColor,
          letterSpacing: "0.01em",
        }}
      >
        {deltaLabel}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  CostChart                                                                  */
/* -------------------------------------------------------------------------- */

export function CostChart({ data, className }: CostChartProps): React.JSX.Element {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  // Before mount we cannot know the resolved theme — default to the dark
  // palette so the eventual hydrated paint matches the app's defaultTheme.
  const isDark = mounted ? resolvedTheme === "dark" : true;

  const spendStroke = isDark ? "#818cf8" : "#4f46e5";
  const spendGradientTop = isDark
    ? "rgba(129,140,248,0.45)"
    : "rgba(79,70,229,0.35)";
  const spendGradientBottom = isDark
    ? "rgba(129,140,248,0.02)"
    : "rgba(79,70,229,0.02)";
  const budgetStroke = isDark ? "#475569" : "#94a3b8";
  const gridStroke = isDark ? "rgba(148,163,184,0.12)" : "#e2e8f0";
  const tickFill = isDark ? "#94a3b8" : "#64748b";
  const cursorStroke = isDark ? "#6366f1" : "#4f46e5";

  return (
    <motion.div variants={fade} className={cn("w-full", className)}>
      {mounted ? (
        <div className="h-[280px] w-full sm:h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={spendGradientTop} />
                  <stop offset="100%" stopColor={spendGradientBottom} />
                </linearGradient>
              </defs>

              <CartesianGrid
                vertical={false}
                stroke={gridStroke}
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="date"
                interval={4}
                tick={{ fill: tickFill, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                width={48}
                tickFormatter={(v: number) =>
                  "$" + (v / 1000).toFixed(1) + "k"
                }
                tick={{ fill: tickFill, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />

              <Tooltip
                cursor={{
                  stroke: cursorStroke,
                  strokeWidth: 1,
                  strokeDasharray: "4 4",
                }}
                content={<ChartTooltip isDark={isDark} />}
              />

              <Area
                type="monotone"
                dataKey="budget"
                stroke={budgetStroke}
                strokeDasharray="6 4"
                strokeWidth={1.5}
                fill="none"
                isAnimationActive
                animationDuration={1000}
              />
              <Area
                type="monotone"
                dataKey="spend"
                stroke={spendStroke}
                strokeWidth={2.5}
                fill="url(#spendGradient)"
                isAnimationActive
                animationDuration={1200}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div
          className="h-[280px] w-full animate-pulse rounded-lg bg-muted/40 sm:h-[340px]"
          aria-hidden="true"
        />
      )}
    </motion.div>
  );
}
