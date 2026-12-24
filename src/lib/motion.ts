import type { Transition, Variants } from "framer-motion";

/**
 * Apple HIG-aligned physics spring presets.
 * - snappy: immediate tactile controls (buttons, pills, segmented controls)
 * - smooth: structural transitions (cards, drawers, sheets, page reveals)
 * - gentle: progress bars, score meters, ambient floats
 */
export const springs = {
  snappy: {
    type: "spring" as const,
    stiffness: 520,
    damping: 36,
    mass: 0.7,
  },
  smooth: {
    type: "spring" as const,
    stiffness: 310,
    damping: 32,
    mass: 0.9,
  },
  gentle: {
    type: "spring" as const,
    stiffness: 200,
    damping: 26,
    mass: 1,
  },
  sheet: {
    type: "spring" as const,
    stiffness: 380,
    damping: 34,
    mass: 0.85,
  },
} satisfies Record<string, Transition>;

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: springs.smooth,
  },
};

export const modalBackdrop: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: "easeIn" } },
};

export const modalSurface: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0, transition: springs.sheet },
  exit: { opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.14, ease: "easeIn" } },
};

export const tapScale = { scale: 0.97 };
export const subtleLift = { y: -2 };
