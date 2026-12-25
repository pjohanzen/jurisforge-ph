import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanKey } from "@/lib/billing/plans";
import { AppHttpError } from "@/lib/http/errors";

export type ApplyPaymentOutcome =
  | "applied"
  | "duplicate"
  | "unknown"
  | "mismatch"
  | "already_paid";

export async function createBillingCheckoutRecord(
  adminSupabase: SupabaseClient,
  params: {
    checkoutSessionId: string;
    userId: string;
    planKey: PlanKey;
    amountCentavos: number;
    accessDays: number;
  }
): Promise<void> {
  const { error } = await adminSupabase.from("billing_checkouts").insert({
    checkout_session_id: params.checkoutSessionId,
    user_id: params.userId,
    plan_key: params.planKey,
    amount_centavos: params.amountCentavos,
    access_days: params.accessDays,
    status: "created",
  });

  if (error) {
    throw new AppHttpError("internal", "Could not record checkout session.");
  }
}

export async function applyBillingCheckoutPayment(
  adminSupabase: SupabaseClient,
  params: {
    eventId: string;
    eventType: string;
    checkoutSessionId: string;
    amountCentavos: number;
    livemode: boolean;
  }
): Promise<ApplyPaymentOutcome> {
  const { data, error } = await adminSupabase.rpc("apply_checkout_payment", {
    p_event_id: params.eventId,
    p_event_type: params.eventType,
    p_checkout_session_id: params.checkoutSessionId,
    p_amount_centavos: params.amountCentavos,
    p_livemode: params.livemode,
  });

  if (error) {
    throw new AppHttpError("internal", "Database error applying payment.");
  }

  if (
    data === "applied" ||
    data === "duplicate" ||
    data === "unknown" ||
    data === "mismatch" ||
    data === "already_paid"
  ) {
    return data;
  }

  return "unknown";
}
