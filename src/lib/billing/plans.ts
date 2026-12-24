import type { PlanTier } from "@/lib/types/domain";

/** OWNER: Lead. Shared by server enforcement and UI copy, so the two can never disagree. */

export type UsageKind = "grade" | "question" | "study_pack";

export interface PlanLimits {
  /** Per day, resetting at midnight Asia/Manila. */
  daily: Record<UsageKind, number>;
}

/**
 * Free covers one full 6-Subject Mini Mock (6 essays) or two 3-Question Sprints a day.
 * Pro limits are fair-use caps, so never describe Pro as "unlimited".
 */
export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: { daily: { grade: 6, question: 3, study_pack: 1 } },
  pro: { daily: { grade: 60, question: 30, study_pack: 10 } },
};

/** Burst limit per user and kind. A Mini Mock grades 6 essays at once, so grade must stay above 6. */
export const BURST_PER_MINUTE: Record<UsageKind, number> = {
  grade: 12,
  question: 4,
  study_pack: 3,
};

export type PlanKey = "pro_monthly" | "pro_bar_season";

export interface PlanOffer {
  key: PlanKey;
  name: string;
  priceCentavos: number;
  /** One-time payment that adds this many days of Pro. Nothing renews automatically. */
  accessDays: number;
  blurb: string;
}

/** Prices follow docs/product-roadmap.md, section "Suggested Pricing Architecture". */
export const PLAN_OFFERS: PlanOffer[] = [
  {
    key: "pro_monthly",
    name: "Pro · 30 days",
    priceCentavos: 44_900,
    accessDays: 30,
    blurb: "One-time payment. Does not renew automatically.",
  },
  {
    key: "pro_bar_season",
    name: "Bar Season Pass",
    priceCentavos: 249_900,
    accessDays: 270,
    blurb: "One-time payment for nine months of Pro.",
  },
];

export const getPlanOffer = (key: string): PlanOffer | undefined =>
  PLAN_OFFERS.find((offer) => offer.key === key);

export const formatPeso = (centavos: number) =>
  `₱${(centavos / 100).toLocaleString("en-PH", {
    minimumFractionDigits: centavos % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
