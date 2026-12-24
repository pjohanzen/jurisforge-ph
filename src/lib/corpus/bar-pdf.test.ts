import { describe, expect, it } from "vitest";
import {
  extractPaperMetadata,
  joinWrappedLines,
  parseBarPaperText,
  stripRunningHeadersAndFooters,
} from "../../../scripts/lib/bar-pdf";
import {
  parseQuamtoCsv,
  parseQuamtoJson,
  validateAndNormalizeQuamtoRows,
} from "../../../scripts/lib/quamto";

function makeSyntheticPaper(itemCount = 20): string[] {
  const coverAndInstructions = [
    "Page 1 of 4",
    "Republic of the Philippines",
    "Supreme Court of the Philippines",
    "Manila",
    "2023 BAR EXAMINATIONS",
    "CIVIL LAW",
    "September 20, 2023",
    "(8:00 A.M. – 12:00 P.M.)",
    `1. This is a 4-hour examination consisting of ${itemCount} essay-type questions worth five points each.`,
    "2. Read each question carefully.",
    "3. Provide a clear and concise answer.",
    "4. Follow the prescribed format in the Examplify Manual.",
    "5. Allocate your time efficiently.",
    "6. Do not type your final answer in the notes box.",
    "7. Technical issues during the exam are rare.",
    "8. Review your answers before submission.",
    "9. Once done, show your proctor the green screen confirming your submission.",
    "10. You can do it.",
    "RAMON PAUL L. HERNANDO",
    "Associate Justice, Supreme Court of the Philippines",
    "Chairperson, 2023 Bar Examinations",
  ].join("\n");

  const questionLines: string[] = ["Page 2 of 4"];
  for (let i = 1; i <= itemCount; i++) {
    if (i === 8) {
      // Embed a wrapped decimal "1.8 million" and a compound line-break hyphen "two-\nstorey"
      questionLines.push(
        `${i}. Eliana sued Ryan for PHP`,
        "1.8 million over a two-",
        "storey building in Makati City. Is the claim valid? Explain.",
        "",
      );
    } else {
      questionLines.push(
        `${i}. Fact pattern for question number ${i} involving`,
        `a party who signed a contract worth PHP ${i},000.00. Is the contract valid? Explain.`,
        "",
      );
    }
  }
  questionLines.push("- NOTHING FOLLOWS -");

  return [coverAndInstructions, questionLines.join("\n")];
}

describe("bar-pdf pure parser", () => {
  it("extracts printed year, subject title, and declared item count from front matter", () => {
    const pages = makeSyntheticPaper(20);
    const meta = extractPaperMetadata(pages);
    expect(meta.printedYear).toBe(2023);
    expect(meta.printedSubject).toBe("CIVIL LAW");
    expect(meta.declaredItemCount).toBe(20);
  });

  it("strips running headers, footers, standalone page numbers, and end-of-exam markers", () => {
    const cleaned = stripRunningHeadersAndFooters([
      "2\n\n1. Question text here.\n\nPage 2 of 7",
      "6 of 7\n\n2. Another question.\n\n- Nothing follows -\n\n6",
    ]);
    expect(cleaned[0]).toBe("1. Question text here.");
    expect(cleaned[1]).toBe("2. Another question.");
  });

  it("preserves compound hyphens across line wraps and strips soft hyphens", () => {
    expect(joinWrappedLines(["Unicameral-", "Parliamentary form"])).toBe(
      "Unicameral-Parliamentary form",
    );
    expect(joinWrappedLines(["two-", "storey house"])).toBe("two-storey house");
    expect(joinWrappedLines(["consti\u00AD", "tutional right"])).toBe("constitutional right");
  });

  it("strips numbered instructions 1..10 and extracts strict sequence 1..20 without tripping on decimals", () => {
    const pages = makeSyntheticPaper(20);
    const res = parseBarPaperText(pages, {
      barYear: 2023,
      spjiSubjectId: "civil",
      sourceUrl: "https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/2023-Civil-Law.pdf",
    });

    expect(res.entries).toHaveLength(20);
    expect(res.entries.map((e) => e.questionNumber)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    expect(res.entries[0].id).toBe("sc-2023-civil-01");
    expect(res.entries[0].sourceLabel).toBe("2023 Bar · Civil Law · Q1");
    expect(res.entries[0].syllabusTopic).toBeNull();
    expect(res.entries[0].subject).toBe("CIVIL LAW");
    expect(res.entries[0].promptText).not.toMatch(/Examplify|proctor|Hernando/i);

    // Item 8 kept "PHP 1.8 million" and "two-storey" intact
    expect(res.entries[7].promptText).toContain("PHP 1.8 million");
    expect(res.entries[7].promptText).toContain("two-storey building");
    expect(res.entries[19].promptText).not.toMatch(/nothing follows/i);
  });

  it("rejects papers with a missing number in the strict 1..N sequence", () => {
    const pages = makeSyntheticPaper(20);
    pages[1] = pages[1].replace(/\n14\. Fact pattern[\s\S]*?(?=\n15\.)/, "\n");

    expect(() =>
      parseBarPaperText(pages, {
        barYear: 2023,
        spjiSubjectId: "civil",
        sourceUrl: "https://sc.judiciary.gov.ph/example.pdf",
      }),
    ).toThrow(/strict sequential items/i);
  });

  it("rejects papers whose printed year disagrees with expected barYear", () => {
    const pages = makeSyntheticPaper(20);
    expect(() =>
      parseBarPaperText(pages, {
        barYear: 2024,
        spjiSubjectId: "civil",
        sourceUrl: "https://sc.judiciary.gov.ph/example.pdf",
      }),
    ).toThrow(/Year mismatch/i);
  });
});

describe("quamto operator importer validation", () => {
  it("parses valid CSV and JSON rows into QUAMTO BarCorpusEntry records", () => {
    const csv = [
      "barYear,subject,questionNumber,syllabusTopic,questionText",
      '2019,"Civil Law",1,"Double Sale","A sold land to B, then sold it again to C. Who has better right? Explain."',
      '2018,"Taxation Law",,"Income Tax","Is the gain taxable? Explain."',
    ].join("\n");

    const rows = parseQuamtoCsv(csv);
    const { entries, errors } = validateAndNormalizeQuamtoRows(rows);
    expect(errors).toEqual([]);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      sourceType: "QUAMTO",
      spjiSubjectId: "civil",
      barYear: 2019,
      questionNumber: 1,
      syllabusTopic: "Double Sale",
    });
    expect(entries[1]).toMatchObject({
      sourceType: "QUAMTO",
      spjiSubjectId: "commercial-tax",
      barYear: 2018,
      questionNumber: null,
      syllabusTopic: "Income Tax",
    });

    const jsonRows = parseQuamtoJson(
      JSON.stringify([
        {
          year: 2017,
          subject: "Criminal Law",
          question: "Did X commit murder or homicide? Explain.",
        },
      ]),
    );
    const jsonRes = validateAndNormalizeQuamtoRows(jsonRows);
    expect(jsonRes.errors).toEqual([]);
    expect(jsonRes.entries).toHaveLength(1);
    expect(jsonRes.entries[0].spjiSubjectId).toBe("criminal");
  });

  it("refuses rows with missing year, missing subject, or missing question text", () => {
    const { entries, errors } = validateAndNormalizeQuamtoRows([
      { barYear: "", subject: "Civil Law", questionText: "Valid question?" },
      { barYear: 2019, subject: "", questionText: "Valid question?" },
      { barYear: 2019, subject: "Civil Law", questionText: "   " },
    ]);
    expect(entries).toEqual([]);
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });
});
