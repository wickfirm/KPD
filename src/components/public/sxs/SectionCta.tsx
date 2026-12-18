"use client";

import { localeHref, type Locale } from "@/lib/locales";
import type { CtaTarget } from "@/lib/cta-link";

/// A button of a section of the landing page whose text and link are edited
/// in the CMS (18 Dec 2026). While its link is a section of this page, it is
/// the button it always was and the page scrolls there itself (`open`); where
/// the editor saved an address, it is a link to that address, in the same
/// clothes. An address outside the site opens in a new tab.
export function SectionCta({ className, label, target, locale, open }: {
  className: string;
  label: string;
  target: CtaTarget;
  locale: Locale;
  /// Scrolls the page to a section, by the id of its element.
  open: (sectionId: string) => void;
}) {
  if (target.kind === "section") {
    return <button className={className} type="button" onClick={() => open(target.id)}>{label}</button>;
  }
  return (
    <a className={className} href={localeHref(target.href, locale)} {...(target.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</a>
  );
}
