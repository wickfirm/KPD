import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readSheet } from "@/lib/translations/import-sheet";

// docs/translations/workbook-corrections.csv holds the cells of the client's
// workbook that cannot be used as they are: the client's review of 17 Dec 2026
// dropped from three of them a link marker or a line break that the page draws
// itself (HANDOVER.md §17). The importer reads the list after the workbook, so
// its row wins there — but only while the list keeps what the workbook lost,
// which is what this checks. A row added there gets a check here.

describe("the corrections of the client's workbook", () => {
  const rows = readSheet(new Uint8Array(readFileSync(join(process.cwd(), "docs", "translations", "workbook-corrections.csv"))));
  const of = (key: string) => {
    const row = rows.find((candidate) => candidate.key === key);
    if (!row) throw new Error(`the corrections list has no row for ${key}`);
    return row;
  };

  it("uses the workbook's own row numbers, once each", () => {
    // The lists for translators are numbered from 597 on, so these never meet theirs.
    const numbers = rows.map((row) => row.row);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const number of numbers) expect(number).toBeLessThan(597);
  });

  it("keeps the two links of the Contact consent line", () => {
    const row = of("contact.termsText");
    expect(row.arabic.match(/\[[^\]]+\]\(\/[^)]+\)/g)).toHaveLength(2);
    expect(row.arabic).toContain("](/terms)");
    expect(row.arabic).toContain("](/privacy-policy)");
  });

  it("keeps the paragraph breaks of the first entry of the History page, in every language", () => {
    const row = of("legacy.timeline[0].body");
    for (const text of [row.english, row.arabic, row.japanese]) expect(text.split("\n"), text.slice(0, 30)).toHaveLength(3);
  });

  it("keeps the line break of the hidden development page's two-line heading, in every language", () => {
    const row = of("chrome.enquireHeading");
    for (const text of [row.english, row.arabic, row.japanese]) expect(text.split("\n"), text.slice(0, 30)).toHaveLength(2);
  });
});
