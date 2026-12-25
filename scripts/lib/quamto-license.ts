import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const QUAMTO_LICENSE_FILE = "LICENSE.json";
export const QUAMTO_LICENSE_TEMPLATE_FILE = "LICENSE.example.json";

export const QUAMTO_LICENSE_FIELDS = [
  "licensor",
  "licensee",
  "scope",
  "grantedOn",
  "confirmedBy",
  "evidence",
] as const;

export type QuamtoLicenseField = (typeof QUAMTO_LICENSE_FIELDS)[number];

export type QuamtoLicense = Record<QuamtoLicenseField, string>;

export type QuamtoLicenseValidation =
  | { ok: true; license: QuamtoLicense }
  | { ok: false; reason: string; missingFields: string[]; placeholderFields: string[] };

const PLACEHOLDER_PATTERN = /<[^>]*>/;

export function validateQuamtoLicense(raw: unknown): QuamtoLicenseValidation {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      reason: "LICENSE.json must be a JSON object",
      missingFields: [...QUAMTO_LICENSE_FIELDS],
      placeholderFields: [],
    };
  }

  const record = raw as Record<string, unknown>;
  const missingFields: string[] = [];
  const placeholderFields: string[] = [];

  for (const field of QUAMTO_LICENSE_FIELDS) {
    const value = record[field];
    if (typeof value !== "string" || value.trim().length === 0) {
      missingFields.push(field);
      continue;
    }
    if (PLACEHOLDER_PATTERN.test(value)) {
      placeholderFields.push(field);
    }
  }

  if (missingFields.length > 0 || placeholderFields.length > 0) {
    const parts: string[] = [];
    if (missingFields.length > 0) parts.push(`missing or empty: ${missingFields.join(", ")}`);
    if (placeholderFields.length > 0) {
      parts.push(`placeholder values in: ${placeholderFields.join(", ")}`);
    }
    return {
      ok: false,
      reason: parts.join("; "),
      missingFields,
      placeholderFields,
    };
  }

  const license = Object.fromEntries(
    QUAMTO_LICENSE_FIELDS.map((field) => [field, (record[field] as string).trim()])
  ) as QuamtoLicense;
  return { ok: true, license };
}

export function parseQuamtoLicenseJson(contents: string): QuamtoLicenseValidation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    return {
      ok: false,
      reason: "LICENSE.json is not valid JSON",
      missingFields: [],
      placeholderFields: [],
    };
  }
  return validateQuamtoLicense(parsed);
}

export function checkQuamtoLicenseFile(licensePath: string): QuamtoLicenseValidation {
  if (!existsSync(licensePath)) {
    return {
      ok: false,
      reason: `${QUAMTO_LICENSE_FILE} is missing`,
      missingFields: [...QUAMTO_LICENSE_FIELDS],
      placeholderFields: [],
    };
  }
  try {
    return parseQuamtoLicenseJson(readFileSync(licensePath, "utf8"));
  } catch {
    return {
      ok: false,
      reason: `${QUAMTO_LICENSE_FILE} could not be read`,
      missingFields: [],
      placeholderFields: [],
    };
  }
}

export type QuamtoGateEnv = Record<string, string | undefined>;

export function isUnlicensedQuamtoAllowed(env: QuamtoGateEnv = process.env): boolean {
  return env.ALLOW_UNLICENSED_QUAMTO?.trim() === "true";
}

export type QuamtoGateResult =
  | { allowed: true; via: "license"; license: QuamtoLicense }
  | { allowed: true; via: "bypass" }
  | { allowed: false; reason: string };

export function evaluateQuamtoGate(
  licensePath: string,
  env: QuamtoGateEnv = process.env
): QuamtoGateResult {
  if (isUnlicensedQuamtoAllowed(env)) {
    return { allowed: true, via: "bypass" };
  }
  const result = checkQuamtoLicenseFile(licensePath);
  if (result.ok) {
    return { allowed: true, via: "license", license: result.license };
  }
  return { allowed: false, reason: result.reason };
}

export const QUAMTO_BYPASS_WARNING = [
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
  "WARNING: ALLOW_UNLICENSED_QUAMTO=true",
  "QuAMTO rows are being processed without a confirmed licence record.",
  "THIS IS FOR LOCAL TESTING ONLY.",
  "Do not deploy, publish, or commit QuAMTO content.",
  "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
].join("\n");

export function requireQuamtoGate(
  licensePath: string,
  action: "import" | "seed" = "import",
  env: QuamtoGateEnv = process.env
): void {
  const result = evaluateQuamtoGate(licensePath, env);
  if (!result.allowed) {
    throw new Error(
      `QuAMTO ${action} refused: data/bar-corpus/quamto/${QUAMTO_LICENSE_FILE} is missing or invalid (${result.reason}). Add a confirmed licence record, or set ALLOW_UNLICENSED_QUAMTO=true for local testing only.`
    );
  }
  if (result.via === "bypass") {
    console.warn(QUAMTO_BYPASS_WARNING);
  }
}

export function isQuamtoLicenseFile(filename: string): boolean {
  return filename === QUAMTO_LICENSE_FILE || filename === QUAMTO_LICENSE_TEMPLATE_FILE;
}

/** QuAMTO data JSON files in a directory, excluding the licence record and template. */
export function listQuamtoDataFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json") && !isQuamtoLicenseFile(name))
    .sort();
}

export function quamtoLicensePath(rootDir: string): string {
  return path.join(rootDir, "data", "bar-corpus", "quamto", QUAMTO_LICENSE_FILE);
}
