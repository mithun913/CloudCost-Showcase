"use client";

import * as React from "react";
import { motion, type Variants } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { fadeUp } from "@/lib/dashboard-animations";
import { cn } from "@/lib/utils";

export interface MetricCardProps {
  title: string;
  /** The big value — can be an AnimatedCounter or plain node. */
  value: React.ReactNode;
  icon: React.ReactNode;
  /** Optional footnote / delta under the value. */
  hint?: React.ReactNode;
  /** Background class for the icon chip, e.g. "bg-primary" or "bg-savings". */
  accentClassName?: string;
  /** Framer Motion variants to inherit from a stagger parent. */
  variants?: Variants;
  className?: string;
}

export function MetricCard({
  title,
  value,
  icon,
  hint,
  accentClassName = "bg-primary",
  variants = fadeUp,
  className,
}: MetricCardProps) {
  return (
    <motion.div
      variants={variants}
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      className={className}
    >
      <Card className="group relative h-full overflow-hidden border-border/60 py-0 transition-shadow duration-300 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10">
        {/* Decorative top sheen that brightens on hover */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <CardContent className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <div className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
                {value}
              </div>
            </div>
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl text-primary-foreground shadow-sm transition-transform duration-300 group-hover:scale-105",
                accentClassName,
              )}
            >
              {icon}
            </div>
          </div>
          {hint ? <div className="mt-3 text-xs">{hint}</div> : null}
        </CardContent>
      </Card>
    </motion.div>
  );
}
