import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PLAN_LIMITS, PLAN_OFFERS, formatPeso } from "@/lib/billing/plans";
import {
  UPGRADE_BILLING_NOTE,
  formatOfferSummary,
  getAllUpgradeCopyStrings,
  getPlanComparisonRows,
} from "./upgrade-copy";

describe("upgrade copy and plan alignment", () => {
  it("derives Free vs Pro comparison strictly from PLAN_LIMITS", () => {
    const rows = getPlanComparisonRows();
    expect(rows).toHaveLength(3);

    const byKind = Object.fromEntries(rows.map((r) => [r.kind, r]));
    expect(byKind.grade.freeValue).toBe(PLAN_LIMITS.free.daily.grade);
    expect(byKind.grade.proValue).toBe(PLAN_LIMITS.pro.daily.grade);
    expect(byKind.question.freeValue).toBe(PLAN_LIMITS.free.daily.question);
    expect(byKind.question.proValue).toBe(PLAN_LIMITS.pro.daily.question);
    expect(byKind.study_pack.freeValue).toBe(PLAN_LIMITS.free.daily.study_pack);
    expect(byKind.study_pack.proValue).toBe(PLAN_LIMITS.pro.daily.study_pack);
  });

  it("formats PLAN_OFFERS prices and one-time pass duration accurately", () => {
    for (const offer of PLAN_OFFERS) {
      const summary = formatOfferSummary(offer);
      expect(summary.price).toBe(formatPeso(offer.priceCentavos));
      expect(summary.duration).toContain(String(offer.accessDays));
    }
  });

  it("explicitly states one-time payment and non-renewal", () => {
    expect(UPGRADE_BILLING_NOTE.toLowerCase()).toContain("pay once");
    expect(UPGRADE_BILLING_NOTE.toLowerCase()).toContain("nothing renews");
    for (const offer of PLAN_OFFERS) {
      expect(offer.blurb.toLowerCase()).toContain("one-time");
    }
  });

  it("never contains the word 'unlimited' anywhere in upgrade copy or billing components", () => {
    const copyStrings = getAllUpgradeCopyStrings();
    for (const text of copyStrings) {
      expect(text.toLowerCase()).not.toContain("unlimited");
      expect(text).not.toContain("!");
      expect(text).not.toContain("—");
    }

    const billingDir = path.resolve(__dirname);
    for (const file of ["upgrade-copy.ts", "UpgradeDialog.tsx", "UpgradeView.tsx"]) {
      const content = fs.readFileSync(path.join(billingDir, file), "utf8");
      expect(content.toLowerCase()).not.toContain("unlimited");
    }
  });
});
