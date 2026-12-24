import "server-only";
import type { PlanOffer } from "@/lib/billing/plans";

export type BillingProviderName = "paymongo" | "google_play";

export interface CreateCheckoutInput {
  userId: string;
  email: string | null;
  offer: PlanOffer;
  referenceNumber: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CreateCheckoutResult {
  checkoutSessionId: string;
  checkoutUrl: string;
}

/**
 * Provider-agnostic checkout seam.
 *
 * Today: implemented by PayMongo Hosted Checkout (`src/lib/billing/paymongo.ts`).
 *
 * Future Google Play Billing seam (for Android TWA / Play Store builds):
 * Implement `BillingProvider` (or a sibling Play purchase-token verifier) that
 * validates the Play Billing receipt via Google Play Developer API and credits
 * entitlements through the same `apply_checkout_payment` SQL function (keyed by
 * Play orderId as `event_id` and purchaseToken as `checkout_session_id`), so web
 * and Android purchases share one idempotent entitlement ledger.
 */
export interface BillingProvider {
  readonly name: BillingProviderName;
  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
}
