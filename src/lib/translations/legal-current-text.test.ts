import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { legalDocuments, legalTabForSlug } from "@/lib/terms-defaults";
import { classify, legalPageEnglish, placeRow, readSheet, sameText, textLeaves } from "@/lib/translations/import-sheet";

// docs/translations/legal-current-text.csv is the list the translators
// translate the Privacy and Cookies pages from. The client's sheet holds older
// wording of those pages, so its rows could not be used: this list has to
// follow the site's document. It fails when the document changes and the list
// was not made again (npx tsx scripts/legal-translation-rows.ts).

describe("the list for the translators", () => {
  const rows = readSheet(new Uint8Array(readFileSync(join(process.cwd(), "docs", "translations", "legal-current-text.csv"))));
  const documentOf = (slug: string) => legalDocuments.find((candidate) => legalTabForSlug(slug) === candidate.id)!;

  it.each(["privacy-policy", "cookie-policy"])("holds every line of the %s page, and each row's Key is the line's exact place", (slug) => {
    const english = legalPageEnglish(documentOf(slug));
    const mine = rows.filter((row) => classify(row).area === slug);
    expect(mine.map((row) => row.english)).toEqual(textLeaves(english.content).map(([, text]) => text));
    for (const row of mine) expect(placeRow(english, row, classify(row).path), `row ${row.row} ${row.key}`).toMatchObject({ byHint: true });
  });

  it("holds the lines of the Terms page that are on it more than once, and no others", () => {
    const english = legalPageEnglish(documentOf("terms"));
    const leaves = textLeaves(english.content[1]);
    const repeated = leaves.filter(([, text]) => leaves.filter(([, other]) => sameText(other, text)).length > 1);
    const mine = rows.filter((row) => classify(row).area === "terms");
    expect(mine.map((row) => row.english)).toEqual(repeated.map(([, text]) => text));
    expect(repeated.length).toBeGreaterThan(0);
    for (const row of mine) expect(placeRow(english, row, classify(row).path), `row ${row.row} ${row.key}`).toMatchObject({ byHint: true });
  });

  it("shares no row number with the other lists for translators", () => {
    // A translator names a row by its number, so no two rows may share one.
    // The lists were numbered one after another (597, 733, 1001); rows added
    // since go on at the end, whatever list they are in (1247, …), so what is
    // checked is the number itself and no longer the order of the lists.
    const lists = ["strings-not-in-sheet.csv", "legal-current-text.csv", "landing-page-strings.csv"].map((name) => [name, readSheet(new Uint8Array(readFileSync(join(process.cwd(), "docs", "translations", name))))] as const);
    const seen = new Map<number, string>();
    for (const [name, list] of lists) for (const row of list) {
      expect(seen.get(row.row) ?? name, `row ${row.row} in ${name}`).toBe(name);
      seen.set(row.row, name);
    }
  });
});
