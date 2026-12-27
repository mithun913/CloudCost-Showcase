import type { Variants, Transition } from "framer-motion";

/**
 * Shared Framer Motion variants for the Cloud Cost Optimizer dashboard.
 * Reused across hero metrics, chart, and table for a cohesive feel.
 */

/** Custom easing — a confident "decelerate" curve. */
export const easeOutExpo: Transition["ease"] = [0.22, 1, 0.36, 1];

/** Parent container that staggers its children's entrance. */
export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.08,
    },
  },
};

/** Fade up + subtle scale-in for cards. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 26, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.55, ease: easeOutExpo },
  },
};

/** Fade + slide in from the left (used for table rows on first paint). */
export const fadeInLeft: Variants = {
  hidden: { opacity: 0, x: -16 },
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, ease: easeOutExpo },
  },
};

/** Exit animation for a resource row being "cleaned up". */
export const cleanupExit: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, x: 0 },
  exit: {
    opacity: 0,
    x: 48,
    scale: 0.96,
    transition: { duration: 0.4, ease: easeOutExpo },
  },
};

/** Simple fade for chart wrapper / sections. */
export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.6, ease: easeOutExpo } },
};
