import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Notice } from "./Notice";

afterEach(() => {
  cleanup();
});

describe("Notice layout", () => {
  it("keeps the inline action beside the text from sm upward by default", () => {
    render(
      <Notice action={<button type="button">Retry</button>}>Message</Notice>
    );
    const notice = screen.getByRole("alert");
    expect(notice.className).toContain("sm:flex-row");
    expect(notice.className).toContain("sm:items-center");
    expect(notice.className).toContain("sm:justify-between");
  });

  it("stacks the action below the text at every width when stacked", () => {
    render(
      <Notice tone="info" layout="stacked" action={<button type="button">Continue</button>}>
        Message
      </Notice>
    );
    const notice = screen.getByRole("status");
    expect(notice.className).toContain("flex-col");
    expect(notice.className).not.toContain("sm:flex-row");
    expect(notice.className).not.toContain("sm:items-center");
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });
});
