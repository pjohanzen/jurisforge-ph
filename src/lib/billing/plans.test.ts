import { describe, expect, it } from "vitest";
import { PLAN_OFFERS, formatPeso, getPlanOffer } from "./plans";

describe("PLAN_OFFERS", () => {
  it("pins both plans: name, price in centavos and access days", () => {
    expect(PLAN_OFFERS).toHaveLength(2);
    expect(getPlanOffer("pro_monthly")).toMatchObject({
      key: "pro_monthly",
      name: "Pro · 30 days",
      priceCentavos: 44_900,
      accessDays: 30,
    });
    expect(getPlanOffer("pro_bar_season")).toMatchObject({
      key: "pro_bar_season",
      name: "Bar Season Pass",
      priceCentavos: 249_900,
      accessDays: 270,
    });
    expect(formatPeso(44_900)).toBe("₱449");
    expect(formatPeso(249_900)).toBe("₱2,499");
  });
});
