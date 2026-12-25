// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as deleteAccount } from "@/app/api/account/route";
import { POST as checkout } from "@/app/api/billing/paymongo/checkout/route";
import { POST as webhook } from "@/app/api/billing/paymongo/webhook/route";
import { PLAN_OFFERS } from "@/lib/billing/plans";
import { USER, call, liveEnv } from "./helpers";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  insert: vi.fn(),
  deleteUser: vi.fn(),
  cookieDelete: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  getAuthUser: async () => USER,
  createServerSupabase: async () => ({}),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    rpc: m.rpc,
    from: () => ({ insert: m.insert }),
    auth: { admin: { deleteUser: m.deleteUser } },
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [{ name: "sb-project-auth-token.0" }, { name: "theme" }],
    delete: m.cookieDelete,
  }),
}));

beforeEach(liveEnv);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function signed(
  payload: unknown,
  {
    secret = "whsk_test",
    at = Math.floor(Date.now() / 1000),
    live = false,
  } = {}
) {
  const raw = JSON.stringify(payload);
  const sig = createHmac("sha256", secret).update(`${at}.${raw}`).digest("hex");
  const header = live ? `t=${at},te=,li=${sig}` : `t=${at},te=${sig},li=`;
  return call("/x", {
    body: raw,
    headers: { origin: "", "paymongo-signature": header },
  });
}

const paid = (type = "checkout_session.payment.paid", livemode = false) => ({
  data: {
    id: "evt_1",
    attributes: {
      type,
      livemode,
      data: {
        id: "cs_1",
        attributes: { payments: [{ attributes: { amount: 44_900, status: "paid" } }] },
      },
    },
  },
});

describe("PayMongo webhook", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("applies a correctly signed payment", async () => {
    m.rpc.mockResolvedValue({ data: "applied", error: null });
    const res = await webhook(signed(paid()));
    expect(res.status).toBe(200);
    expect(m.rpc).toHaveBeenCalledWith("apply_checkout_payment", {
      p_event_id: "evt_1",
      p_event_type: "checkout_session.payment.paid",
      p_checkout_session_id: "cs_1",
      p_amount_centavos: 44_900,
      p_livemode: false,
    });
  });

  it("applies a correctly signed live-mode payment using li", async () => {
    vi.stubEnv("PAYMONGO_SECRET_KEY", "sk_live_123");
    m.rpc.mockResolvedValue({ data: "applied", error: null });
    const res = await webhook(signed(paid("checkout_session.payment.paid", true), { live: true }));
    expect(res.status).toBe(200);
    expect(m.rpc).toHaveBeenCalledWith("apply_checkout_payment", {
      p_event_id: "evt_1",
      p_event_type: "checkout_session.payment.paid",
      p_checkout_session_id: "cs_1",
      p_amount_centavos: 44_900,
      p_livemode: true,
    });
  });

  it("refuses stale timestamps, malformed headers, and livemode mismatches", async () => {
    const fourDaysAgo = Math.floor(Date.now() / 1000) - 4 * 24 * 60 * 60;
    expect((await webhook(signed(paid(), { at: fourDaysAgo }))).status).toBe(401);
    expect(
      (
        await webhook(
          call("/x", {
            body: paid(),
            headers: { origin: "", "paymongo-signature": "not-a-valid-header" },
          })
        )
      ).status
    ).toBe(401);
    // Signed with te= while event claims livemode: true
    expect((await webhook(signed(paid("checkout_session.payment.paid", true), { live: false }))).status).toBe(401);
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("refuses a forged or missing signature before touching the database", async () => {
    expect((await webhook(signed(paid(), { secret: "guess" }))).status).toBe(401);
    expect((await webhook(call("/x", { body: paid() }))).status).toBe(401);
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("refuses a body changed after signing", async () => {
    const original = signed(paid());
    const tampered = call("/x", {
      body: JSON.stringify(paid()).replace("44900", "1"),
      headers: { "paymongo-signature": original.headers.get("paymongo-signature")! },
    });
    expect((await webhook(tampered)).status).toBe(401);
  });

  it("returns an error when the database fails, so PayMongo tries again", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    expect((await webhook(signed(paid()))).status).toBe(500);
  });

  it("accepts repeats and other event types quietly", async () => {
    m.rpc.mockResolvedValue({ data: "duplicate", error: null });
    expect((await webhook(signed(paid()))).status).toBe(200);
    expect((await webhook(signed(paid("payment.failed")))).status).toBe(200);
    expect(m.rpc).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["sk_live_123", false],
    ["sk_test_123", true],
  ])("D1-04: with %s, ignores and logs an event with livemode %s", async (key, live) => {
    vi.stubEnv("PAYMONGO_SECRET_KEY", key);
    const res = await webhook(signed(paid("checkout_session.payment.paid", live), { live }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ outcome: "ignored" });
    expect(m.rpc).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("evt_1"));
  });

  it("D1-05: asks PayMongo to retry a payment for a checkout it does not know, and logs it", async () => {
    m.rpc.mockResolvedValue({ data: "unknown", error: null });
    expect((await webhook(signed(paid()))).status).toBe(500);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("cs_1"));
  });

  it("raises an alarm for a payment it cannot match", async () => {
    m.rpc.mockResolvedValue({ data: "mismatch", error: null });
    expect((await webhook(signed(paid()))).status).toBe(200);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("mismatch"));
  });
});

describe("checkout", () => {
  const offer = PLAN_OFFERS[0];
  const paymongo = () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ data: { id: "cs_1", attributes: { checkout_url: "https://checkout.paymongo.com/cs_1" } } })
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("charges the server's price and records it against the caller", async () => {
    const fetchMock = paymongo();
    m.insert.mockResolvedValue({ error: null });
    const res = await checkout(call("/x", { body: { planKey: offer.key } }));
    expect(await res.json()).toEqual({ checkoutUrl: "https://checkout.paymongo.com/cs_1" });
    expect(String(fetchMock.mock.calls[0][1].body)).toContain(String(offer.priceCentavos));
    expect(m.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        checkout_session_id: "cs_1",
        user_id: USER.id,
        amount_centavos: offer.priceCentavos,
        access_days: offer.accessDays,
      })
    );
  });

  it("never sends anyone to pay for a checkout it could not record", async () => {
    paymongo();
    m.insert.mockResolvedValue({ error: { message: "down" } });
    const res = await checkout(call("/x", { body: { planKey: offer.key } }));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("checkout.paymongo.com");
  });
});

describe("account deletion", () => {
  const request = () => call("/x", { method: "DELETE", body: { confirm: "DELETE" } });

  it("deletes only the caller and signs them out", async () => {
    m.deleteUser.mockResolvedValue({ error: null });
    expect((await deleteAccount(request())).status).toBe(200);
    expect(m.deleteUser).toHaveBeenCalledWith(USER.id);
    expect(m.cookieDelete.mock.calls).toEqual([["sb-project-auth-token.0"]]);
  });

  it("rejects any user id supplied in the body and never deletes another user", async () => {
    const res = await deleteAccount(
      call("/x", { method: "DELETE", body: { confirm: "DELETE", userId: "other-user" } })
    );
    expect(res.status).toBe(400);
    expect(m.deleteUser).not.toHaveBeenCalled();
  });

  it("keeps the student signed in when deletion fails", async () => {
    m.deleteUser.mockResolvedValue({ error: { message: "down" } });
    expect((await deleteAccount(request())).status).toBe(500);
    expect(m.cookieDelete).not.toHaveBeenCalled();
  });
});
