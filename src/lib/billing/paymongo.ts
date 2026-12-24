import "server-only";
import crypto from "node:crypto";
import { AppHttpError } from "@/lib/http/errors";
import type {
  BillingProvider,
  CreateCheckoutInput,
  CreateCheckoutResult,
} from "./provider";

export const PAYMONGO_CHECKOUT_URL =
  "https://api.paymongo.com/v1/checkout_sessions";

/** Allowed Philippine checkout channels supported by PayMongo Hosted Checkout. */
export const PAYMONGO_PAYMENT_METHOD_TYPES = [
  "card",
  "gcash",
  "paymaya",
  "grab_pay",
  "qrph",
] as const;

/**
 * PayMongo retries a failed delivery up to 12 times with growing delays, and its docs do not say
 * whether the signature timestamp is refreshed. A short window could therefore drop a real payment.
 * Replays are harmless either way: each event id is applied once (billing_events primary key).
 */
const DEFAULT_WEBHOOK_MAX_AGE_SECONDS = 3 * 24 * 60 * 60;
const HEX_64_RE = /^[0-9a-f]{64}$/i;

interface PayMongoCheckoutResponse {
  data?: {
    id?: unknown;
    attributes?: {
      checkout_url?: unknown;
    };
  };
}

export function createPayMongoProvider(secretKey: string): BillingProvider {
  return {
    name: "paymongo",
    async createCheckout(
      input: CreateCheckoutInput
    ): Promise<CreateCheckoutResult> {
      const authToken = Buffer.from(`${secretKey}:`, "utf8").toString("base64");
      const attributes: Record<string, unknown> = {
        send_email_receipt: true,
        show_description: true,
        show_line_items: true,
        description: `JurisForge PH: ${input.offer.name}`,
        reference_number: input.referenceNumber,
        line_items: [
          {
            currency: "PHP",
            amount: input.offer.priceCentavos,
            name: input.offer.name,
            description: input.offer.blurb,
            quantity: 1,
          },
        ],
        payment_method_types: [...PAYMONGO_PAYMENT_METHOD_TYPES],
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        metadata: {
          plan_key: input.offer.key,
          reference_number: input.referenceNumber,
        },
      };

      if (input.email) {
        attributes.billing = { email: input.email };
      }

      let response: Response;
      try {
        response = await fetch(PAYMONGO_CHECKOUT_URL, {
          method: "POST",
          headers: {
            Authorization: `Basic ${authToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ data: { attributes } }),
          signal: AbortSignal.timeout(20_000),
        });
      } catch {
        throw new AppHttpError(
          "internal",
          "Could not reach the payment provider. Please try again."
        );
      }

      if (!response.ok) {
        throw new AppHttpError(
          "internal",
          "Could not start checkout right now. Please try again."
        );
      }

      const payload = (await response
        .json()
        .catch(() => null)) as PayMongoCheckoutResponse | null;
      const checkoutSessionId = payload?.data?.id;
      const checkoutUrl = payload?.data?.attributes?.checkout_url;

      if (
        typeof checkoutSessionId !== "string" ||
        !checkoutSessionId ||
        typeof checkoutUrl !== "string" ||
        !checkoutUrl
      ) {
        throw new AppHttpError(
          "internal",
          "Payment provider returned an unexpected checkout response."
        );
      }

      return { checkoutSessionId, checkoutUrl };
    },
  };
}

export interface ParsedPayMongoSignature {
  timestamp: number;
  te: string;
  li: string;
}

export function parsePayMongoSignatureHeader(
  header: string | null
): ParsedPayMongoSignature | null {
  if (!header) return null;
  const parts = header
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;

  let rawT: string | undefined;
  let te = "";
  let li = "";

  for (const part of parts) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) return null;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key === "t") rawT = val;
    else if (key === "te") te = val;
    else if (key === "li") li = val;
  }

  if (!rawT || !/^\d+$/.test(rawT)) return null;
  const timestamp = Number(rawT);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) return null;
  if (!te && !li) return null;

  return { timestamp, te, li };
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!HEX_64_RE.test(a) || !HEX_64_RE.test(b)) return false;
  const bufA = Buffer.from(a.toLowerCase(), "hex");
  const bufB = Buffer.from(b.toLowerCase(), "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface VerifiedWebhookEvent {
  eventId: string;
  eventType: string;
  livemode: boolean;
  checkoutSessionId: string | null;
  paidAmountCentavos: number;
}

export type WebhookVerificationResult =
  | { ok: true; event: VerifiedWebhookEvent }
  | { ok: false; reason: string };

/**
 * Verifies Paymongo-Signature (HMAC-SHA256 of `${t}.${rawBody}`) before parsing JSON,
 * rejects very old timestamps, and confirms the matched signature (`li` vs `te`)
 * matches the event's `livemode`.
 */
export function verifyAndParsePayMongoWebhook(options: {
  rawBody: string;
  signatureHeader: string | null;
  webhookSecret: string;
  nowSeconds?: number;
  maxAgeSeconds?: number;
}): WebhookVerificationResult {
  const parsedHeader = parsePayMongoSignatureHeader(options.signatureHeader);
  if (!parsedHeader) {
    return { ok: false, reason: "missing_or_malformed_signature" };
  }

  const nowSeconds = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const maxAgeSeconds = options.maxAgeSeconds ?? DEFAULT_WEBHOOK_MAX_AGE_SECONDS;
  const age = nowSeconds - parsedHeader.timestamp;
  if (age > maxAgeSeconds || age < -maxAgeSeconds) {
    return { ok: false, reason: "stale_timestamp" };
  }

  const expectedHex = crypto
    .createHmac("sha256", options.webhookSecret)
    .update(`${parsedHeader.timestamp}.${options.rawBody}`, "utf8")
    .digest("hex");

  const matchesTest = timingSafeHexEqual(parsedHeader.te, expectedHex);
  const matchesLive = timingSafeHexEqual(parsedHeader.li, expectedHex);

  // Verify before parsing JSON so untrusted payloads are rejected first.
  if (!matchesTest && !matchesLive) {
    return { ok: false, reason: "invalid_signature" };
  }

  let body: unknown;
  try {
    body = JSON.parse(options.rawBody);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }

  if (!body || typeof body !== "object") {
    return { ok: false, reason: "invalid_payload" };
  }

  const data = (body as Record<string, unknown>).data;
  if (!data || typeof data !== "object") {
    return { ok: false, reason: "missing_event_data" };
  }

  const dataObj = data as Record<string, unknown>;
  const eventId = typeof dataObj.id === "string" ? dataObj.id : "";
  const attributes =
    dataObj.attributes && typeof dataObj.attributes === "object"
      ? (dataObj.attributes as Record<string, unknown>)
      : null;

  if (!eventId || !attributes) {
    return { ok: false, reason: "missing_event_attributes" };
  }

  const eventType = typeof attributes.type === "string" ? attributes.type : "";
  const livemode = attributes.livemode;
  if (!eventType || typeof livemode !== "boolean") {
    return { ok: false, reason: "missing_event_type_or_livemode" };
  }

  // Enforce strict correspondence between livemode and li/te signature.
  if (livemode && !matchesLive) {
    return { ok: false, reason: "livemode_signature_mismatch" };
  }
  if (!livemode && !matchesTest) {
    return { ok: false, reason: "testmode_signature_mismatch" };
  }

  const resource =
    attributes.data && typeof attributes.data === "object"
      ? (attributes.data as Record<string, unknown>)
      : null;

  const checkoutSessionId =
    resource && typeof resource.id === "string" ? resource.id : null;

  const paidAmountCentavos = extractPaidAmountCentavos(resource);

  return {
    ok: true,
    event: {
      eventId,
      eventType,
      livemode,
      checkoutSessionId,
      paidAmountCentavos,
    },
  };
}

function extractPaidAmountCentavos(
  resource: Record<string, unknown> | null
): number {
  if (!resource) return 0;
  const attrs =
    resource.attributes && typeof resource.attributes === "object"
      ? (resource.attributes as Record<string, unknown>)
      : null;
  if (!attrs) return 0;

  const payments = attrs.payments;
  if (!Array.isArray(payments)) return 0;

  let totalPaid = 0;
  for (const payment of payments) {
    if (!payment || typeof payment !== "object") continue;
    const paymentAttrs = (payment as Record<string, unknown>).attributes;
    if (!paymentAttrs || typeof paymentAttrs !== "object") continue;
    const p = paymentAttrs as Record<string, unknown>;
    const status = typeof p.status === "string" ? p.status.toLowerCase() : "";
    const currency =
      typeof p.currency === "string" ? p.currency.toUpperCase() : "PHP";
    const amount = p.amount;
    if (
      status === "paid" &&
      currency === "PHP" &&
      typeof amount === "number" &&
      Number.isInteger(amount) &&
      amount > 0
    ) {
      totalPaid += amount;
    }
  }

  return totalPaid;
}
