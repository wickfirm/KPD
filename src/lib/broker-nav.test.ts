import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "./i18n";
import { localeHref, localizeHtmlLinks, type Locale } from "./locales";
import { getArticleShell, withoutHeaderCta } from "./news-shell";
import { articleShellWords } from "./article-shell-words";
import { localizeShellWords } from "./shell-words";
import { injectNavDevelopments } from "./nav-developments";
import { brokerNavEntry, brokerNavHtml, injectBrokerRegistration } from "./broker-nav";

// The news article page shows the client's header as it came. ArticleView runs
// it through these steps (here with no CMS developments and no saved contact
// details), and the "Broker registration" entry goes in last.
const shellPart = (html: string, locale: Locale) => injectBrokerRegistration(localizeShellWords(localizeHtmlLinks(injectNavDevelopments(html, []), locale), locale, articleShellWords(locale, {})), locale);
const headerEntries = (html: string) => html.match(/<a class="header-brokers"[^>]*>[\s\S]*?<\/a>/g) ?? [];
const menuEntries = (html: string) => html.match(/<li class="menu-item menu-item-main"><a href="(?:\/(?:ar|ja))?\/brokers">[^<]*<\/a><\/li>/g) ?? [];
const withoutEntries = (html: string) => html
  .replace(/\n *<a class="header-brokers"[^>]*>[\s\S]*?<\/a>/, "")
  .replace(/\n *<li class="menu-item menu-item-main"><a href="(?:\/(?:ar|ja))?\/brokers">[^<]*<\/a><\/li>/, "");
const locales: Locale[] = ["en", "ar", "ja"];

describe("the menu's \"Broker registration\" entry", () => {
  it.each(locales)("reads in %s and goes to that language's page", (locale) => {
    const entry = brokerNavEntry(locale);
    expect(entry.href).toBe(localeHref("/brokers", locale));
    // The words the spans show (the space between two spans is not one).
    const words = (html: string) => [...html.matchAll(/>([^<>]+)</g)].map((match) => match[1]).filter((word) => word.trim()).join("|");
    expect(words(entry.headerInner)).toBe(`${t(locale, "nav.brokerRegistration").replace(" ", "|")}|${t(locale, "nav.brokers")}`);
    expect(entry.menuInner).toBe(t(locale, "nav.brokerRegistration"));
    const { header, menu } = brokerNavHtml(locale);
    expect(header).toBe(`<a class="header-brokers" href="${localeHref("/brokers", locale)}">${entry.headerInner}</a>`);
    expect(menu).toBe(`<li class="menu-item menu-item-main"><a href="${localeHref("/brokers", locale)}">${t(locale, "nav.brokerRegistration")}</a></li>`);
  });

  it("English is the delivered header's kind of markup, with the three spans its styles expect", () => {
    const { header, menu } = brokerNavHtml("en");
    expect(header).toBe('<a class="header-brokers" href="/brokers"><span class="header-brokers__long">Broker</span> <span class="header-brokers__long">registration</span><span class="header-brokers__short">Brokers</span></a>');
    expect(menu).toBe('<li class="menu-item menu-item-main"><a href="/brokers">Broker registration</a></li>');
  });

  describe("on the news article page", () => {
    const { beforeMain, afterMain } = getArticleShell();

    it.each(locales)("follows Contact in the header and in the phone menu, in %s", (locale) => {
      const page = shellPart(`${beforeMain}${afterMain}`, locale);
      expect(headerEntries(page)).toEqual([brokerNavHtml(locale).header]);
      expect(menuEntries(page)).toEqual([brokerNavHtml(locale).menu]);
      const contact = localeHref("/contact", locale);
      // Right after Contact's link, inside the right-hand group of the header.
      expect(page).toMatch(new RegExp(`<nav class="header-nav header-nav-right"[^>]*>(?:(?!<\\/nav>)[\\s\\S])*?<a href="${contact}"[^>]*>[^<]*</a>\\n *<a class="header-brokers"`));
      // Right after Contact's line, in the phone menu's list.
      expect(page).toMatch(new RegExp(`<li class="menu-item menu-item-main"><a href="${contact}"[^>]*>[^<]*</a></li>\\n *<li class="menu-item menu-item-main"><a href="${localeHref("/brokers", locale)}"`));
      // The header has the entry once in the page: the footer and the body are not touched.
      expect(headerEntries(shellPart(beforeMain, locale)).length + headerEntries(shellPart(afterMain, locale)).length).toBe(1);
    });

    it.each(locales)("moves nothing else in %s", (locale) => {
      const before = localizeShellWords(localizeHtmlLinks(injectNavDevelopments(`${beforeMain}${afterMain}`, []), locale), locale, articleShellWords(locale, {}));
      expect(withoutEntries(shellPart(`${beforeMain}${afterMain}`, locale))).toBe(before);
    });

    it.each(locales)("is not put in twice in %s", (locale) => {
      const once = shellPart(`${beforeMain}${afterMain}`, locale);
      expect(injectBrokerRegistration(once, locale)).toBe(once);
    });
  });

  it("is left out where the delivered markup has no place for it", () => {
    const other = '<nav class="header-nav header-nav-right"><a href="/x">X</a></nav><ul class="menu-list"><li class="menu-item menu-item-main"><a href="/x">X</a></li></ul>';
    expect(injectBrokerRegistration(other, "en")).toBe(other);
    expect(injectBrokerRegistration("", "ar")).toBe("");
  });

  it("is spelled out in one file: the React header takes it from there too", () => {
    const header = readFileSync(join(process.cwd(), "src/components/public/site-shell-header.tsx"), "utf8");
    expect(header).not.toMatch(/header-brokers__/);
    expect(header).toMatch(/className="header-brokers" href=\{broker\.href\} dangerouslySetInnerHTML=\{\{ __html: broker\.headerInner \}\}/);
    expect(header).toMatch(/<Link href=\{broker\.href\} dangerouslySetInnerHTML=\{\{ __html: broker\.menuInner \}\}/);
  });
});

describe("the header's button on the news article page", () => {
  const { beforeMain, afterMain } = getArticleShell();
  const start = beforeMain.indexOf('<button class="btn-pill header-book-call"');
  const end = beforeMain.indexOf("</button>", start) + "</button>".length;

  it("is in the delivered header once", () => {
    expect(start).toBeGreaterThan(0);
    expect(beforeMain.match(/header-book-call/g)).toHaveLength(1);
    expect(afterMain).not.toContain("header-book-call");
  });

  it("comes off whole when it is switched off, and nothing else moves", () => {
    const out = withoutHeaderCta(beforeMain);
    expect(out).not.toContain("header-book-call");
    expect(out).toBe(beforeMain.slice(0, start) + beforeMain.slice(end));
  });

  it("leaves a shell without one as it came", () => {
    const other = '<header><nav class="header-nav header-nav-right"><a href="/contact">Contact</a></nav></header>';
    expect(withoutHeaderCta(other)).toBe(other);
    expect(withoutHeaderCta("")).toBe("");
  });
});
