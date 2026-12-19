import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Arabic and Japanese stylesheets are static files under public/, loaded
// only by pages in that language. Nothing bundles them, so a font file that is
// moved or renamed would only show up as a 404 on those pages.

const publicDir = new URL("../../public/", import.meta.url);
const localeStylesheet = (name: string) => readFileSync(new URL(`locales/${name}`, publicDir), "utf8");

/// Every file a stylesheet refers to with url(...), relative to the stylesheet.
function referencedFiles(css: string): string[] {
  return [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((match) => match[1]).filter((url) => !/^(https?:)?\/\//.test(url) && !url.startsWith("/"));
}

function stylesheetAndImports(name: string): { file: string; css: string }[] {
  const file = `locales/${name}`;
  const css = localeStylesheet(name);
  const imports = [...css.matchAll(/@import\s+["']([^"']+)["']/g)].map((match) => match[1]);
  return [{ file, css }, ...imports.flatMap((path) => stylesheetAndImports(path.replace(/^(\.\.\/)+/, "")))];
}

/// A selector list split on the commas that separate its selectors, not on
/// the ones inside :is(...), :where(...) and the like.
function splitSelectors(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of selector) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (character === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += character;
  }
  parts.push(current);
  return parts.map((part) => part.trim());
}

describe("the Arabic and Japanese stylesheets", () => {
  it.each(["ar.css", "ja.css"])("%s names a font file that exists for every face it declares", (name) => {
    const sheets = stylesheetAndImports(name);
    expect(sheets.length).toBeGreaterThan(0);
    for (const { file, css } of sheets) {
      for (const url of referencedFiles(css)) {
        expect(existsSync(new URL(url, new URL(file, publicDir))), `${file} -> ${url}`).toBe(true);
      }
    }
  });

  // A rule may sit inside an @media block (the Japanese headings since 27 Nov
  // 2026): the block's own line is an at-rule, not a selector, and every rule
  // inside it is checked here like any other.
  it.each(["ar.css", "ja.css"])("%s only has rules scoped to its own language", (name) => {
    const language = name.slice(0, 2);
    const css = localeStylesheet(name).replace(/\/\*[\s\S]*?\*\//g, "").replace(/@font-face\s*\{[^}]*\}/g, "");
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim()).filter((selector) => selector !== "" && !selector.startsWith("@"));
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) {
      for (const part of splitSelectors(selector)) expect(part, name).toMatch(new RegExp(`^html\\[lang="${language}"\\]`));
    }
  });

  it("ships the Japanese font as the package's own stylesheet, unmodified", () => {
    const css = readFileSync(new URL("fonts/noto-sans-jp/wght.css", publicDir), "utf8");
    expect(css.match(/@font-face/g)?.length).toBe(124);
    for (const url of referencedFiles(css)) expect(existsSync(new URL(`fonts/noto-sans-jp/${url}`, publicDir)), url).toBe(true);
  });

  it("styles the language switcher through its own classes only", () => {
    const css = localeStylesheet("language-switcher.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim()).filter((selector) => selector !== "" && !selector.startsWith("@"));
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors) {
      for (const part of splitSelectors(selector)) expect(part).toMatch(/^\.kpd-lang/);
    }
  });

  // The header holds the language word twice, after About and last of its row, and shows exactly
  // one of them at each width: the last one from 1181px, the other from 768 to 1180px, and none
  // on a phone, where the delivered desktop navigation is gone (with the header's button the last
  // place needs 1600px). The rules are resolved here as a browser resolves `display` for the two
  // elements, so that a rule added later cannot show both, or neither, at some width.
  it("shows one language word in the header at every width, and none on a phone", () => {
    const css = localeStylesheet("language-switcher.css").replace(/\/\*[\s\S]*?\*\//g, "");
    type Rule = { media: string; selector: string; weight: number; order: number; display: string };
    const rules: Rule[] = [];
    let media = "";
    // A media block's opening, its closing brace, or one rule (its braces included).
    const pattern = /(@media\s*([^{]+)\{\s*)|(\})|(([^{}]+)\{([^{}]*)\})/g;
    for (const match of css.matchAll(pattern)) {
      if (match[1]) media = match[2].trim();
      else if (match[3]) media = "";
      else if (match[4]) {
        const selector = match[5].trim();
        if (selector.startsWith("@")) continue;
        const display = /(?:^|;)\s*display\s*:\s*([^;]+);?/.exec(match[6])?.[1].trim();
        if (!display) continue;
        for (const part of splitSelectors(selector)) {
          // Only a rule that lays out the word's own root (a class or an attribute counts).
          if (!/^\.kpd-lang--header[\w.\[\]="-]*$/.test(part)) continue;
          rules.push({ media, selector: part, weight: (part.match(/\.[\w-]+|\[[^\]]*\]/g) ?? []).length, order: rules.length, display });
        }
      }
    }
    expect(rules.map((rule) => rule.selector)).toContain(".kpd-lang--header");
    const shownAt = (width: number, classes: string[]) => {
      const applies = (text: string) => {
        const min = /\(min-width:\s*(\d+)px\)/.exec(text)?.[1], max = /\(max-width:\s*(\d+)px\)/.exec(text)?.[1];
        return (!min || width >= Number(min)) && (!max || width <= Number(max));
      };
      const matching = rules.filter((rule) => applies(rule.media) && (rule.selector.match(/\.[\w-]+/g) ?? []).every((name) => classes.includes(name.slice(1))));
      matching.sort((a, b) => a.weight - b.weight || a.order - b.order);
      return matching.at(-1)?.display ?? "(no rule)";
    };
    for (const button of [false, true]) {
      const state = [...(button ? ["kpd-lang--with-button"] : [])];
      const afterAbout = (width: number) => shownAt(width, ["kpd-lang", "kpd-lang--header", "kpd-lang--after-about", ...state]);
      const last = (width: number) => shownAt(width, ["kpd-lang", "kpd-lang--header", "kpd-lang--last", ...state]);
      const name = `button ${button ? "on" : "off"}`;
      for (const width of [320, 390, 767, 768, 800, 1024, 1180, 1181, 1280, 1366, 1367, 1440, 1599, 1600, 1601, 1920, 2560, 3840]) {
        if (width < 768) { expect(last(width), `${name}, ${width}px`).toBe("none"); expect(afterAbout(width), `${name}, ${width}px`).toBe("none"); }
        else if (width < 1181 || (button && width < 1600)) { expect(afterAbout(width), `${name}, ${width}px`).toBe("inline-flex"); expect(last(width), `${name}, ${width}px`).toBe("none"); }
        else { expect(last(width), `${name}, ${width}px`).toBe("inline-flex"); expect(afterAbout(width), `${name}, ${width}px`).toBe("none"); }
      }
    }
  });
});
