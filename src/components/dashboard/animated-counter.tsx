"use client";

import * as React from "react";
import { animate, useMotionValue } from "framer-motion";
import { cn } from "@/lib/utils";

export interface AnimatedCounterProps {
  /** Target value to animate towards. */
  value: number;
  /** Animation duration in seconds. */
  duration?: number;
  /** Decimal places to render. */
  decimals?: number;
  /** Prefix string (e.g. "$"). */
  prefix?: string;
  /** Suffix string (e.g. "%"). */
  suffix?: string;
  /** Extra classes for the span. */
  className?: string;
}

/**
 * A number that ticks up (or down) smoothly using Framer Motion's imperative
 * `animate`. Re-runs whenever `value` changes, so it animates from its previous
 * value to the new one — perfect for the wasted-spend metric that decreases
 * as resources get cleaned up.
 */
export function AnimatedCounter({
  value,
  duration = 1.4,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: AnimatedCounterProps) {
  const motionValue = useMotionValue(0);
  const [display, setDisplay] = React.useState(() =>
    (0).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }),
  );

  React.useEffect(() => {
    const controls = animate(motionValue, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplay(
          latest.toLocaleString("en-US", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }),
        );
      },
    });
    return () => controls.stop();
  }, [value, duration, decimals, motionValue]);

  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
