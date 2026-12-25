import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { PLAN_OFFERS, formatPeso } from "../src/lib/billing/plans";
import {
  checkQuamtoLicenseFile,
  listQuamtoDataFiles,
  QUAMTO_LICENSE_FILE,
} from "./lib/quamto-license";

type CheckStatus = "PASS" | "WARN" | "MISSING" | "SKIPPED" | "PENDING";

const REQUIRED_TABLES = [
  "profiles",
  "bar_questions",
  "essay_submissions",
  "study_packs",
  "exam_sessions",
  "usage_ledger",
  "billing_checkouts",
  "billing_events",
] as const;

const MIN_BAR_QUESTIONS = 588;
const SHA256_FINGERPRINT_PATTERN = /^(?:[0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let missingCount = 0;
let warnCount = 0;
let pendingCount = 0;

function record(status: CheckStatus, label: string, detail: string): void {
  if (status === "MISSING") missingCount += 1;
  if (status === "WARN") warnCount += 1;
  if (status === "PENDING") pendingCount += 1;
  console.log(`[${status}] ${label}: ${detail}`);
}

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? "";
}

function parseEnvFile(contents: string): Record<string, string> {
  const parsed: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const withoutExport = line.startsWith("export ")
      ? line.slice("export ".length).trim()
      : line;
    const equalsIndex = withoutExport.indexOf("=");
    if (equalsIndex <= 0) continue;
    const key = withoutExport.slice(0, equalsIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = withoutExport.slice(equalsIndex + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }
  return parsed;
}

/** Load `.env.local` then `.env` without overriding values already in process.env. */
function loadEnvFiles(rootDir: string): string[] {
  const loaded: string[] = [];
  const candidates = [".env.local", ".env"];
  for (const filename of candidates) {
    const filePath = path.join(rootDir, filename);
    if (!existsSync(filePath)) continue;
    try {
      const parsed = parseEnvFile(readFileSync(filePath, "utf8"));
      for (const [key, value] of Object.entries(parsed)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }
      loaded.push(filename);
    } catch {
      console.warn(`Could not read ${filename}; continuing with process.env.`);
    }
  }
  return loaded;
}

function checkSiteUrl(): void {
  const raw = readEnv("NEXT_PUBLIC_SITE_URL");
  if (!raw) {
    record("MISSING", "NEXT_PUBLIC_SITE_URL", "MISSING");
    return;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    record("WARN", "NEXT_PUBLIC_SITE_URL", "INVALID URL (could not parse)");
    return;
  }

  const warnings: string[] = [];
  if (url.protocol !== "https:") warnings.push("not https");
  if (
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1" ||
    url.hostname === "[::1]" ||
    url.hostname === "::1"
  ) {
    warnings.push("localhost host");
  }

  if (warnings.length > 0) {
    record("WARN", "NEXT_PUBLIC_SITE_URL", `${raw} (${warnings.join(", ")})`);
  } else {
    record("PASS", "NEXT_PUBLIC_SITE_URL", raw);
  }
}

function checkSupabaseEnv(): void {
  const url = readEnv("NEXT_PUBLIC_SUPABASE_URL");
  if (!url) {
    record("MISSING", "NEXT_PUBLIC_SUPABASE_URL", "MISSING (demo mode)");
  } else {
    try {
      new URL(url);
      record("PASS", "NEXT_PUBLIC_SUPABASE_URL", "CONFIGURED");
    } catch {
      record("WARN", "NEXT_PUBLIC_SUPABASE_URL", "INVALID URL (could not parse)");
    }
  }

  const publishableKey = readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const anonKey = readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (publishableKey) {
    record("PASS", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "CONFIGURED");
  } else if (anonKey) {
    record(
      "PASS",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "CONFIGURED via NEXT_PUBLIC_SUPABASE_ANON_KEY"
    );
  } else {
    record(
      "MISSING",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "MISSING (or NEXT_PUBLIC_SUPABASE_ANON_KEY)"
    );
  }

  const serviceRoleKey = readEnv("SUPABASE_SERVICE_ROLE_KEY");
  const secretKey = readEnv("SUPABASE_SECRET_KEY");
  if (serviceRoleKey) {
    record("PASS", "SUPABASE_SERVICE_ROLE_KEY", "CONFIGURED");
  } else if (secretKey) {
    record(
      "PASS",
      "SUPABASE_SERVICE_ROLE_KEY",
      "CONFIGURED via SUPABASE_SECRET_KEY"
    );
  } else {
    record(
      "MISSING",
      "SUPABASE_SERVICE_ROLE_KEY",
      "MISSING (or SUPABASE_SECRET_KEY)"
    );
  }
}

function checkAiEnv(): void {
  if (readEnv("GEMINI_API_KEY")) {
    record("PASS", "GEMINI_API_KEY", "CONFIGURED");
  } else {
    record("MISSING", "GEMINI_API_KEY", "MISSING");
  }

  if (readEnv("GEMINI_MODEL")) {
    record("PASS", "GEMINI_MODEL", "CONFIGURED");
  } else {
    record(
      "WARN",
      "GEMINI_MODEL",
      "MISSING (default gemini-3.8-flash will be used)"
    );
  }

  if (readEnv("GEMINI_EMBEDDING_MODEL")) {
    record("PASS", "GEMINI_EMBEDDING_MODEL", "CONFIGURED");
  } else {
    record(
      "WARN",
      "GEMINI_EMBEDDING_MODEL",
      "MISSING (default gemini-embedding-001 will be used)"
    );
  }
}

function checkPayMongoEnv(): void {
  const secretKey = readEnv("PAYMONGO_SECRET_KEY");
  if (!secretKey) {
    record("MISSING", "PAYMONGO_SECRET_KEY", "MISSING");
  } else if (secretKey.startsWith("sk_live_")) {
    record("PASS", "PAYMONGO_SECRET_KEY", "CONFIGURED (live)");
  } else if (secretKey.startsWith("sk_test_")) {
    record("WARN", "PAYMONGO_SECRET_KEY", "CONFIGURED (test)");
  } else {
    record(
      "WARN",
      "PAYMONGO_SECRET_KEY",
      "CONFIGURED (unrecognized prefix; expected sk_live_ or sk_test_)"
    );
  }

  if (readEnv("PAYMONGO_WEBHOOK_SECRET")) {
    record("PASS", "PAYMONGO_WEBHOOK_SECRET", "CONFIGURED");
  } else {
    record("MISSING", "PAYMONGO_WEBHOOK_SECRET", "MISSING");
  }
}

function checkPricing(): void {
  const summary = PLAN_OFFERS.map(
    (offer) => `${formatPeso(offer.priceCentavos)} for ${offer.accessDays} days`
  ).join(", ");
  record(
    "PASS",
    "Pricing",
    `${summary} (confirm before switching to live PayMongo keys)`
  );
}

function checkSupportAndLegalEnv(): void {
  const supportEmail = readEnv("NEXT_PUBLIC_SUPPORT_EMAIL");
  if (!supportEmail) {
    record("MISSING", "NEXT_PUBLIC_SUPPORT_EMAIL", "MISSING");
  } else if (!EMAIL_PATTERN.test(supportEmail)) {
    record("WARN", "NEXT_PUBLIC_SUPPORT_EMAIL", "FORMAT ERROR (invalid email address)");
  } else {
    record("PASS", "NEXT_PUBLIC_SUPPORT_EMAIL", "CONFIGURED");
  }

  if (readEnv("NEXT_PUBLIC_LEGAL_REVIEWED") === "true") {
    record("PASS", "NEXT_PUBLIC_LEGAL_REVIEWED", "CONFIRMED");
  } else {
    record(
      "PENDING",
      "NEXT_PUBLIC_LEGAL_REVIEWED",
      "PENDING (counsel review of /privacy and /terms)"
    );
  }

  if (readEnv("NEXT_PUBLIC_OPERATOR_LEGAL_NAME")) {
    record("PASS", "NEXT_PUBLIC_OPERATOR_LEGAL_NAME", "CONFIGURED");
  } else {
    record(
      "PENDING",
      "NEXT_PUBLIC_OPERATOR_LEGAL_NAME",
      "PENDING (operator legal name for /terms)"
    );
  }

  if (readEnv("NEXT_PUBLIC_OPERATOR_ADDRESS")) {
    record("PASS", "NEXT_PUBLIC_OPERATOR_ADDRESS", "CONFIGURED");
  } else {
    record(
      "PENDING",
      "NEXT_PUBLIC_OPERATOR_ADDRESS",
      "PENDING (registered Philippine address for /terms)"
    );
  }
}

function checkQuamtoLicence(rootDir: string): void {
  const quamtoDir = path.join(rootDir, "data", "bar-corpus", "quamto");
  const dataFiles = listQuamtoDataFiles(quamtoDir);
  if (dataFiles.length === 0) {
    record("PASS", "QUAMTO licence", "no QUAMTO data");
    return;
  }
  const result = checkQuamtoLicenseFile(path.join(quamtoDir, QUAMTO_LICENSE_FILE));
  if (result.ok) {
    record("PASS", "QUAMTO licence", "CONFIRMED");
  } else {
    record("WARN", "QUAMTO licence", `NOT CONFIRMED (${result.reason})`);
  }
}

function checkTwaEnv(): void {
  const packageName = readEnv("ANDROID_TWA_PACKAGE");
  const packageAlias = readEnv("ANDROID_TWA_PACKAGE_NAME");
  if (packageName) {
    record("PASS", "ANDROID_TWA_PACKAGE", "CONFIGURED");
  } else if (packageAlias) {
    record(
      "PASS",
      "ANDROID_TWA_PACKAGE",
      "CONFIGURED via ANDROID_TWA_PACKAGE_NAME"
    );
  } else {
    record(
      "MISSING",
      "ANDROID_TWA_PACKAGE",
      "MISSING (or ANDROID_TWA_PACKAGE_NAME)"
    );
  }

  const fingerprintsRaw = readEnv("ANDROID_TWA_SHA256");
  const fingerprintsAlias = readEnv("ANDROID_TWA_SHA256_FINGERPRINTS");
  const fingerprintValue = fingerprintsRaw || fingerprintsAlias;
  const viaAlias = !fingerprintsRaw && Boolean(fingerprintsAlias);
  if (!fingerprintValue) {
    record(
      "MISSING",
      "ANDROID_TWA_SHA256",
      "MISSING (or ANDROID_TWA_SHA256_FINGERPRINTS)"
    );
  } else {
    const fingerprints = fingerprintValue
      .split(",")
      .map((fp) => fp.trim())
      .filter(Boolean);
    const allValid =
      fingerprints.length > 0 &&
      fingerprints.every((fp) => SHA256_FINGERPRINT_PATTERN.test(fp));
    if (allValid) {
      record(
        "PASS",
        "ANDROID_TWA_SHA256",
        `CONFIGURED (${fingerprints.length} valid SHA-256 fingerprint(s)${
          viaAlias ? " via ANDROID_TWA_SHA256_FINGERPRINTS" : ""
        })`
      );
    } else {
      record(
        "WARN",
        "ANDROID_TWA_SHA256",
        "INVALID format (expected colon-separated SHA-256 hex fingerprints)"
      );
    }
  }

}

function sanitizeErrorMessage(message: string): string {
  return message.replace(/\s+/g, " ").trim().slice(0, 200);
}

async function probeLiveSupabase(): Promise<void> {
  const supabaseUrl = readEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey =
    readEnv("SUPABASE_SERVICE_ROLE_KEY") || readEnv("SUPABASE_SECRET_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    record(
      "SKIPPED",
      "Supabase live DB probe",
      "SKIPPED (demo mode / Supabase env missing)"
    );
    return;
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  for (const table of REQUIRED_TABLES) {
    try {
      const { count, error } = await supabase
        .from(table)
        .select("*", { head: true, count: "exact" });

      if (error) {
        record(
          "MISSING",
          `table public.${table}`,
          `NOT ACCESSIBLE (${sanitizeErrorMessage(error.message)})`
        );
        continue;
      }

      if (table === "bar_questions") {
        if (typeof count === "number" && count < MIN_BAR_QUESTIONS) {
          record(
            "WARN",
            `table public.${table}`,
            `ACCESSIBLE but only ${count}/${MIN_BAR_QUESTIONS} questions seeded`
          );
        } else {
          record(
            "PASS",
            `table public.${table}`,
            `ACCESSIBLE (${count ?? "unknown"} rows)`
          );
        }
      } else {
        record(
          "PASS",
          `table public.${table}`,
          `ACCESSIBLE (${count ?? "unknown"} rows)`
        );
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      record(
        "MISSING",
        `table public.${table}`,
        `NOT ACCESSIBLE (${sanitizeErrorMessage(message)})`
      );
    }
  }

  try {
    const { data, error } = await supabase
      .schema("pg_catalog")
      .from("pg_class")
      .select("relname,relrowsecurity")
      .in("relname", [...REQUIRED_TABLES]);

    if (error || !Array.isArray(data)) {
      record(
        "SKIPPED",
        "RLS status",
        "pg_class not exposed over PostgREST; table accessibility reported above"
      );
      return;
    }

    const rows = data as Array<{ relname: string; relrowsecurity: boolean | null }>;
    const disabled = rows
      .filter((row) => row.relrowsecurity !== true)
      .map((row) => row.relname);
    if (disabled.length > 0) {
      record(
        "WARN",
        "RLS status",
        `RLS disabled or unknown on: ${disabled.join(", ")}`
      );
    } else {
      record(
        "PASS",
        "RLS status",
        `RLS enabled on ${rows.length}/${REQUIRED_TABLES.length} checked table(s)`
      );
    }
  } catch {
    record(
      "SKIPPED",
      "RLS status",
      "pg_class not exposed over PostgREST; table accessibility reported above"
    );
  }
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const loadedFiles = loadEnvFiles(rootDir);

  console.log("JurisForge PH - Go-Live Preflight");
  console.log(
    `Env files loaded: ${loadedFiles.length > 0 ? loadedFiles.join(", ") : "none (using process.env)"}`
  );
  console.log("");

  console.log("App & site URL");
  checkSiteUrl();

  console.log("");
  console.log("Supabase");
  checkSupabaseEnv();

  console.log("");
  console.log("AI");
  checkAiEnv();

  console.log("");
  console.log("PayMongo");
  checkPayMongoEnv();

  console.log("");
  console.log("Pricing");
  checkPricing();

  console.log("");
  console.log("Android TWA / Play Store");
  checkTwaEnv();

  console.log("");
  console.log("Support and legal");
  checkSupportAndLegalEnv();

  console.log("");
  console.log("QuAMTO licence");
  checkQuamtoLicence(rootDir);

  console.log("");
  console.log("Database");
  await probeLiveSupabase();

  console.log("");
  if (missingCount > 0 || pendingCount > 0) {
    const parts: string[] = [];
    if (missingCount > 0) parts.push(`${missingCount} missing items`);
    if (pendingCount > 0) parts.push(`${pendingCount} pending items`);
    console.log(`GO-LIVE READY: NO (${parts.join(", ")})`);
  } else if (warnCount > 0) {
    console.log(`GO-LIVE READY: YES (${warnCount} warnings)`);
  } else {
    console.log("GO-LIVE READY: YES");
  }
}

main().catch((cause) => {
  const message = cause instanceof Error ? cause.message : String(cause);
  console.error(`Preflight failed: ${sanitizeErrorMessage(message)}`);
  process.exitCode = 1;
});
