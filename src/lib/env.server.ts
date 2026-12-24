import "server-only";
import { isDemoMode, EnvError } from "./env";

export {
  EnvError,
  getSiteUrl,
  getSupabasePublicEnv,
  getSupabaseUrl,
  isDemoMode,
} from "./env";

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const DEFAULT_GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";

export function getServiceRoleKey(): string {
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    "";

  if (!key) {
    throw new EnvError(
      "Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY).",
      ["SUPABASE_SERVICE_ROLE_KEY"]
    );
  }

  return key;
}

export function getGeminiEnv(): {
  apiKey: string | null;
  model: string;
  embeddingModel: string;
} {
  const rawKey = process.env.GEMINI_API_KEY?.trim() || null;
  // In deployed production demo mode, never expose a real Gemini key as an open proxy.
  const apiKey =
    isDemoMode() && process.env.NODE_ENV === "production" ? null : rawKey;

  return {
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    embeddingModel:
      process.env.GEMINI_EMBEDDING_MODEL?.trim() ||
      DEFAULT_GEMINI_EMBEDDING_MODEL,
  };
}

export function getPayMongoEnv(): {
  secretKey: string;
  webhookSecret: string;
} | null {
  const secretKey = process.env.PAYMONGO_SECRET_KEY?.trim() ?? "";
  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET?.trim() ?? "";

  if (!secretKey || !webhookSecret) {
    return null;
  }

  return { secretKey, webhookSecret };
}
