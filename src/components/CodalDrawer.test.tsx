import { describe, expect, it } from "vitest";
import { codalCitation, splitSummary } from "@/components/CodalDrawer";

const base = { codeName: "Civil Code", articleNumber: "Art. 1", title: "Title" };

describe("codal summaries", () => {
  it("separates the Summary marker from the text", () => {
    expect(splitSummary("Summary: A short restatement.")).toEqual({
      isSummary: true,
      text: "A short restatement.",
    });
    expect(splitSummary("The text of the law.")).toEqual({
      isSummary: false,
      text: "The text of the law.",
    });
  });

  it("never quotes a summary as the text of the law", () => {
    expect(codalCitation({ ...base, content: "Summary: Short." })).toBe(
      "Civil Code, Art. 1 (Title). Summary: Short."
    );
    expect(codalCitation({ ...base, content: "Exact text." })).toBe(
      'Civil Code, Art. 1 (Title): "Exact text."'
    );
  });
});
