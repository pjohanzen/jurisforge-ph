import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  evaluateQuamtoGate,
  isUnlicensedQuamtoAllowed,
  parseQuamtoLicenseJson,
  QUAMTO_LICENSE_FIELDS,
  validateQuamtoLicense,
} from "../../../scripts/lib/quamto-license";

const validLicense = {
  licensor: "Example Licensor",
  licensee: "Example Licensee",
  scope: "Local review use only",
  grantedOn: "2026-12-01",
  confirmedBy: "Example Reviewer",
  evidence: "Signed agreement ref 123",
};

describe("QuAMTO licence check", () => {
  it("accepts a complete record with no placeholder values", () => {
    const result = validateQuamtoLicense(validLicense);
    expect(result.ok).toBe(true);
    expect(QUAMTO_LICENSE_FIELDS).toEqual([
      "licensor",
      "licensee",
      "scope",
      "grantedOn",
      "confirmedBy",
      "evidence",
    ]);
  });

  it("rejects missing, blank and non-string fields", () => {
    const blank = { ...validLicense, evidence: "   " };
    const result = validateQuamtoLicense(blank);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.missingFields).toContain("evidence");

    const missing = { ...validLicense, licensor: undefined };
    expect(validateQuamtoLicense(missing).ok).toBe(false);
    expect(validateQuamtoLicense(null).ok).toBe(false);
  });

  it("rejects angle-bracket placeholders and invalid JSON", () => {
    const templateText = readFileSync(
      "data/bar-corpus/quamto/LICENSE.example.json",
      "utf8"
    );
    const template = parseQuamtoLicenseJson(templateText);
    expect(template.ok).toBe(false);
    if (!template.ok) {
      expect(template.placeholderFields).toEqual([...QUAMTO_LICENSE_FIELDS]);
    }

    const onePlaceholder = validateQuamtoLicense({
      ...validLicense,
      confirmedBy: "<name and role>",
    });
    expect(onePlaceholder.ok).toBe(false);
    expect(parseQuamtoLicenseJson("{not json").ok).toBe(false);
  });

  it("allows bypass only when ALLOW_UNLICENSED_QUAMTO is exactly true", () => {
    expect(isUnlicensedQuamtoAllowed({ ALLOW_UNLICENSED_QUAMTO: "true" })).toBe(true);
    expect(isUnlicensedQuamtoAllowed({ ALLOW_UNLICENSED_QUAMTO: "false" })).toBe(false);
    expect(isUnlicensedQuamtoAllowed({})).toBe(false);
  });

  it("refuses a missing licence file unless the local bypass is set", () => {
    expect(evaluateQuamtoGate("/definitely/missing/LICENSE.json", {}).allowed).toBe(false);
    expect(
      evaluateQuamtoGate("/definitely/missing/LICENSE.json", {
        ALLOW_UNLICENSED_QUAMTO: "true",
      })
    ).toEqual({ allowed: true, via: "bypass" });
  });
});
