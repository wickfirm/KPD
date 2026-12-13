import { t } from "@/lib/i18n";
import { localeHref, type Locale } from "@/lib/locales";

// ── The menu's "Broker registration" entry ────────────────────────────────────
//
// Not in the delivered header (13 Dec 2026). It sits after Contact in the
// header's right-hand group and in the phone menu. Every page that shows the
// site header has it: the React header (site-shell-header.tsx), and the news
// article pages, which show the client's header as it came. Both take the
// entry from here, so it cannot differ between them. Its styles are in
// public.css ("Header: \"Broker registration\" beside Contact").

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type BrokerNavEntry = {
  /// Where the entry goes, in the page's language.
  href: string;
  /// The header shows the label as one span a word, so that a narrow header
  /// can stack them, and then the short name that tablets show in its place.
  headerInner: string;
  /// The phone menu shows the whole label.
  menuInner: string;
};

export function brokerNavEntry(locale: Locale): BrokerNavEntry {
  const label = t(locale, "nav.brokerRegistration");
  const cut = label.indexOf(" ");
  const span = (word: string) => `<span class="header-brokers__long">${escapeHtml(word)}</span>`;
  return {
    href: localeHref("/brokers", locale),
    headerInner: `${cut === -1 ? span(label) : `${span(label.slice(0, cut))} ${span(label.slice(cut + 1))}`}<span class="header-brokers__short">${escapeHtml(t(locale, "nav.brokers"))}</span>`,
    menuInner: escapeHtml(label),
  };
}

/// The entry as HTML for a page shell that is not React's.
export function brokerNavHtml(locale: Locale): { header: string; menu: string } {
  const entry = brokerNavEntry(locale);
  const href = escapeHtml(entry.href);
  return {
    header: `<a class="header-brokers" href="${href}">${entry.headerInner}</a>`,
    menu: `<li class="menu-item menu-item-main"><a href="${href}">${entry.menuInner}</a></li>`,
  };
}

/// Puts the entry after Contact in a delivered shell's header and phone menu,
/// where the React header never reaches (the news article pages). Run it after
/// the shell's own words were replaced: the entry is written in the page's
/// language already, and that replacement works only on words it knows. Each
/// insertion is skipped if its anchor is not found or the entry is already
/// there, so a changed delivered file can never break the page.
export function injectBrokerRegistration(html: string, locale: Locale): string {
  if (html.includes('class="header-brokers"')) return html;
  const { header, menu } = brokerNavHtml(locale);
  // Contact's link in the page's language: "/contact", "/ar/contact", "/ja/contact".
  const contact = 'href="(?:/(?:ar|ja))?/contact"';
  return html
    .replace(new RegExp(`(<nav class="header-nav header-nav-right"[^>]*>(?:(?!<\\/nav>)[\\s\\S])*?<a ${contact}[^>]*>[^<]*<\\/a>)`), (found) => `${found}\n            ${header}`)
    .replace(new RegExp(`(<li class="menu-item menu-item-main"><a ${contact}[^>]*>[^<]*<\\/a><\\/li>)`), (found) => `${found}\n        ${menu}`);
}
