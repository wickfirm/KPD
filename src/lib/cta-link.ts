// ── Where a button leads ─────────────────────────────────────────────────────
// A button's link is edited in the CMS as one text box (client feedback,
// 18 Dec 2026). What an editor writes there is read here, the same way on every
// page:
// - a section of the same page, written as an anchor ("#floor-plans") and one
//   the page knows: the page scrolls to it itself, as its own buttons do;
// - a page of the site ("/contact") or another site ("https://…"): a link;
// - nothing, or anything else (a bare word, "javascript:…"): the button keeps
//   the section it was designed to open. An editor's typing can never turn a
//   button into something a browser would run.

/// A page of the site ("/contact") or another site ("https://…"), and nothing else.
export function isAddress(value: string): boolean {
  return /^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value);
}

export type CtaTarget =
  /// A section of the same page, by the id its element carries.
  | { kind: "section"; id: string }
  /// An address the button opens as a link; `external` when it leaves the site.
  | { kind: "link"; href: string; external: boolean };

/// `saved` is the "Button link" box; `designed` the section the button opens
/// while the box is blank; `sections` the ids the page can scroll to.
export function ctaTarget(saved: unknown, designed: string, sections: readonly string[]): CtaTarget {
  const value = typeof saved === "string" ? saved.trim() : "";
  if (!value) return { kind: "section", id: designed };
  if (value.startsWith("#")) {
    const id = value.slice(1);
    // An anchor the page does not know cannot be reached by scrolling: the button keeps its own section.
    return { kind: "section", id: sections.includes(id) ? id : designed };
  }
  if (!isAddress(value)) return { kind: "section", id: designed };
  return { kind: "link", href: value, external: /^https?:\/\//i.test(value) };
}
