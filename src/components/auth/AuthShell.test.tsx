import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthShell } from "./AuthShell";

vi.mock("./auth-helpers", () => ({
  getAuthEnvState: () => ({ status: "demo" }),
}));

afterEach(() => {
  cleanup();
});

describe("AuthShell demo notice", () => {
  it("stacks the continue action below the notice text", () => {
    render(
      <AuthShell title="Sign in" description="Access your saved work.">
        <form />
      </AuthShell>
    );
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("Accounts are not set up on this copy");
    expect(notice.className).toContain("flex-col");
    expect(notice.className).not.toContain("sm:flex-row");
    expect(
      screen.getByRole("link", { name: "Continue without an account" })
    ).toBeInTheDocument();
  });
});
