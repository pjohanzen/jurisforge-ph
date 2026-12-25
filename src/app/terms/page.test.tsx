import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TermsPage from "./page";

vi.mock("@/components/AppShell", () => ({
  StudyHeader: () => <header data-testid="study-header" />,
}));

const ENV_KEYS = [
  "NEXT_PUBLIC_LEGAL_REVIEWED",
  "NEXT_PUBLIC_OPERATOR_LEGAL_NAME",
  "NEXT_PUBLIC_OPERATOR_ADDRESS",
  "NEXT_PUBLIC_SUPPORT_EMAIL",
] as const;

const DRAFT_NOTICE =
  "This page is a draft and is being reviewed before launch.";
const LEGAL_NAME_FALLBACK =
  "[Operator legal name to be added before launch]";
const ADDRESS_FALLBACK =
  "[Registered Philippine address to be added before launch]";
const SUPPORT_EMAIL_FALLBACK =
  "our support email (to be added before launch)";
const BANNED_STRINGS = [
  "hypo",
  "hypothetical",
  "forms lab",
  "examplify",
  "unlimited",
  "!",
  "—",
];

let savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  cleanup();
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

function expectNoBannedStrings(text: string) {
  const normalized = text.toLowerCase();
  for (const banned of BANNED_STRINGS) {
    expect(normalized.includes(banned), `banned string found: ${banned}`).toBe(
      false
    );
  }
}

describe("TermsPage", () => {
  it("renders draft notice, operator placeholders, plan prices, refund policy and support fallback when env is unset", () => {
    const { container } = render(<TermsPage />);
    const text = container.textContent ?? "";

    expect(screen.getByText(DRAFT_NOTICE)).toBeInTheDocument();
    expect(screen.getByText(LEGAL_NAME_FALLBACK)).toBeInTheDocument();
    expect(screen.getByText(ADDRESS_FALLBACK)).toBeInTheDocument();

    expect(text).toContain("Pro · 30 days");
    expect(text).toContain("₱449");
    expect(text).toContain("30 days of Pro access");
    expect(text).toContain("Bar Season Pass");
    expect(text).toContain("₱2,499");
    expect(text).toContain("270 days of Pro access");

    expect(text.toLowerCase()).toContain("one-time, non-recurring");
    expect(text).toContain("PayMongo");
    expect(
      screen.getByRole("heading", { name: "Refund policy" })
    ).toBeInTheDocument();
    expect(text).toContain("7 calendar days");
    expect(text).toContain("Consumer Act of the Philippines");
    expect(screen.getAllByText(SUPPORT_EMAIL_FALLBACK).length).toBeGreaterThan(
      0
    );
  });

  it("renders configured operator details, mailto support link and hides the draft notice when env is set", () => {
    process.env.NEXT_PUBLIC_OPERATOR_LEGAL_NAME = "  Test Operator Name  ";
    process.env.NEXT_PUBLIC_OPERATOR_ADDRESS =
      "  Test Notice Address, Philippines  ";
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL = "support@example.test";
    process.env.NEXT_PUBLIC_LEGAL_REVIEWED = "true";

    const { container } = render(<TermsPage />);
    const text = container.textContent ?? "";

    expect(screen.getByText("Test Operator Name")).toBeInTheDocument();
    expect(
      screen.getByText("Test Notice Address, Philippines")
    ).toBeInTheDocument();
    const emailLinks = screen.getAllByRole("link", {
      name: "support@example.test",
    });
    expect(emailLinks.length).toBeGreaterThan(0);
    for (const link of emailLinks) {
      expect(link).toHaveAttribute("href", "mailto:support@example.test");
    }

    expect(screen.queryByText(DRAFT_NOTICE)).not.toBeInTheDocument();
    expect(text).not.toContain(LEGAL_NAME_FALLBACK);
    expect(text).not.toContain(ADDRESS_FALLBACK);
    expect(text).not.toContain(SUPPORT_EMAIL_FALLBACK);
  });

  it("renders zero banned strings in page copy", () => {
    const { container } = render(<TermsPage />);
    expectNoBannedStrings(container.textContent ?? "");
  });
});
