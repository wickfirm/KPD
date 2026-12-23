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

/// A section's "Register your interest" button (23 Dec 2026): its text is its own box in the
/// editor, and while its link box is blank (`target` is null) it opens the registration form,
/// the button it always was. A link saved in that box makes it a `SectionCta`.
export function InterestCta({ className, label, target, locale, open, openForm }: {
  className: string;
  label: string;
  /// Where the link box sends it: null while the box is blank or leads to nowhere.
  target: CtaTarget | null;
  locale: Locale;
  open: (sectionId: string) => void;
  /// Opens the registration form.
  openForm: () => void;
}) {
  if (!target) return <button className={className} type="button" onClick={openForm}>{label}</button>;
  return <SectionCta className={className} label={label} target={target} locale={locale} open={open} />;
}
