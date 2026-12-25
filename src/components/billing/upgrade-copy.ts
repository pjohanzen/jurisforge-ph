import {
  PLAN_LIMITS,
  PLAN_OFFERS,
  formatPeso,
  type PlanOffer,
  type UsageKind,
} from "@/lib/billing/plans";
import type { PlanTier } from "@/lib/types/domain";

export interface PlanComparisonRow {
  kind: UsageKind;
  label: string;
  freeLabel: string;
  proLabel: string;
  freeValue: number;
  proValue: number;
}

export const USAGE_KIND_LABELS: Record<UsageKind, string> = {
  grade: "Graded essays",
  question: "Generated practice problems",
  study_pack: "Practice Lab study packs",
};

export const UPGRADE_BILLING_NOTE =
  "You pay once through PayMongo, with GCash, Maya, GrabPay, QR Ph or a card. Nothing renews automatically. Buying again adds days to the ones you have left.";

export const UPGRADE_NOT_OPEN_NOTE =
  "Upgrades are not open yet. You can keep using the Free daily limits.";

export const PLAY_STORE_LIMITS_NOTE =
  "Manage your plan on the web or via Google Play when available. Daily limits reset at midnight Philippine time.";

export function getPlanComparisonRows(): PlanComparisonRow[] {
  const kinds: UsageKind[] = ["grade", "question", "study_pack"];
  return kinds.map((kind) => {
    const freeValue = PLAN_LIMITS.free.daily[kind];
    const proValue = PLAN_LIMITS.pro.daily[kind];
    return {
      kind,
      label: USAGE_KIND_LABELS[kind],
      freeValue,
      proValue,
      freeLabel: `${freeValue} / day`,
      proLabel: `${proValue} / day`,
    };
  });
}

export function getPlanDisplayName(tier: PlanTier): string {
  return tier === "pro" ? "Pro" : "Free";
}

export function formatOfferSummary(offer: PlanOffer): {
  price: string;
  duration: string;
  blurb: string;
} {
  return {
    price: formatPeso(offer.priceCentavos),
    duration: `${offer.accessDays} days of Pro access`,
    blurb: offer.blurb,
  };
}

export function getAllUpgradeCopyStrings(): string[] {
  const rows = getPlanComparisonRows();
  return [
    UPGRADE_BILLING_NOTE,
    UPGRADE_NOT_OPEN_NOTE,
    PLAY_STORE_LIMITS_NOTE,
    ...rows.flatMap((row) => [row.label, row.freeLabel, row.proLabel]),
    ...PLAN_OFFERS.flatMap((offer) => [
      offer.name,
      offer.blurb,
      formatPeso(offer.priceCentavos),
      `${offer.accessDays} days of Pro access`,
    ]),
  ];
}

/** Formats an ISO timestamp in Philippine time (Asia/Manila). */
export function formatManilaDateTime(iso: string | null | undefined): string {
  if (!iso) return "midnight Philippine time";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "midnight Philippine time";
  try {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date) + " PHT";
  } catch {
    return "midnight Philippine time";
  }
}

export function formatManilaDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch {
    return null;
  }
}
