import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createPayMongoProvider } from "@/lib/billing/paymongo";
import { getPlanOffer } from "@/lib/billing/plans";
import { checkoutRequestSchema, type CheckoutResponse } from "@/lib/contracts/api";
import { getPayMongoEnv, getSiteUrl } from "@/lib/env.server";
import { AppHttpError, assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { createBillingCheckoutRecord } from "@/lib/services/billing";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export const POST = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const { planKey } = await readJson(request, checkoutRequestSchema);

  const env = getPayMongoEnv();
  if (!env) throw new AppHttpError("not_configured", "Payments are not available yet.");
  const offer = getPlanOffer(planKey);
  if (!offer) throw new AppHttpError("invalid_request");

  const site = process.env.NEXT_PUBLIC_SITE_URL ? getSiteUrl() : new URL(request.url).origin;
  const { checkoutSessionId, checkoutUrl } = await createPayMongoProvider(env.secretKey).createCheckout({
    userId: user.id,
    email: user.email,
    offer,
    referenceNumber: randomUUID(),
    successUrl: `${site}/upgrade?status=success`,
    cancelUrl: `${site}/upgrade?status=cancelled`,
  });

  // Saved before the student sees the payment page. If this fails they never get a page to pay on.
  await createBillingCheckoutRecord(createAdminSupabase(), {
    checkoutSessionId,
    userId: user.id,
    planKey: offer.key,
    amountCentavos: offer.priceCentavos,
    accessDays: offer.accessDays,
  });
  return NextResponse.json({ checkoutUrl } satisfies CheckoutResponse);
});
