import { NextResponse } from "next/server";
import { verifyAndParsePayMongoWebhook } from "@/lib/billing/paymongo";
import { getPayMongoEnv } from "@/lib/env.server";
import { AppHttpError, handleRoute, readRawBody } from "@/lib/http";
import { applyBillingCheckoutPayment } from "@/lib/services/billing";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const PAID = "checkout_session.payment.paid";

/**
 * Called by PayMongo, not by a browser: the signature is the only authentication.
 * A 2xx stops redelivery, so anything that might succeed later must return an error instead.
 */
export const POST = handleRoute(async (request: Request) => {
  const env = getPayMongoEnv();
  if (!env) throw new AppHttpError("not_configured");

  const verified = verifyAndParsePayMongoWebhook({
    rawBody: await readRawBody(request),
    signatureHeader: request.headers.get("paymongo-signature"),
    webhookSecret: env.webhookSecret,
  });
  if (!verified.ok) {
    console.warn(`[billing] Webhook rejected: ${verified.reason}`);
    throw new AppHttpError("unauthenticated", "Invalid signature.");
  }

  const { event } = verified;
  if (event.eventType !== PAID || !event.checkoutSessionId) {
    return NextResponse.json({ received: true, outcome: "ignored" });
  }
  // Test cards must never buy real access, and a live event cannot belong to a test deployment.
  if (event.livemode !== env.secretKey.startsWith("sk_live_")) {
    console.warn(`[billing] Ignored event ${event.eventId}: livemode ${event.livemode} does not match the configured key.`);
    return NextResponse.json({ received: true, outcome: "ignored" });
  }

  const outcome = await applyBillingCheckoutPayment(createAdminSupabase(), {
    eventId: event.eventId,
    eventType: event.eventType,
    checkoutSessionId: event.checkoutSessionId,
    amountCentavos: event.paidAmountCentavos,
    livemode: event.livemode,
  });
  if (outcome === "unknown" || outcome === "mismatch") {
    console.error(`[billing] Payment needs review: ${outcome}, event ${event.eventId}, checkout ${event.checkoutSessionId}`);
  }
  // The checkout row may still be restored or repaired, so ask PayMongo to send this event again.
  if (outcome === "unknown") throw new AppHttpError("internal");
  return NextResponse.json({ received: true, outcome });
});
