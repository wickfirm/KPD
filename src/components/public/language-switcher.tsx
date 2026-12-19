"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import { localeName, nameLang, pageInLocale, type Locale } from "@/lib/locales";
import { t } from "@/lib/i18n";

/// Links to the same page in the site's other published languages.
///
/// Where it appears decides its form:
/// - header: the current language as a small trigger that opens a panel with
///   every published language. It takes the room of one menu link, and is
///   made after the delivered Media menu (since 18 Dec 2026: two inline links
///   took too much of the delivered header). The header renders it twice, and
///   the stylesheet (public/locales/language-switcher.css) shows one: from
///   1181px the one that is last of the header's row, at its outer end (the
///   user's word of 19 Dec 2026), and from 768 to 1180px the one after About,
///   where the delivered header has no room for it at that end. So the
///   keyboard's order of focus is the order the eye reads at every width.
///   `last` tells the two apart; `withButton` says the header shows its
///   button ("Enquire now" in Site settings), which leaves room for the last
///   place only from 1600px.
/// - menu: the mobile menu panel of the main site, a white list.
/// - overlay: the dark full-screen menus of the seven x seven landing.
/// - footer: the legal row.
/// Every form lists every published language and marks the current one as plain
/// text.
///
/// The page's address is read here because the shell (header, footer) is
/// shared by every page and does not know which one is showing. Each link is a
/// plain anchor, so switching is a full page load. That is on purpose:
/// "/about" and "/ar/about" are the same route under the hood, and a soft
/// navigation between them would translate the page while leaving <html lang>
/// and the direction as they were.
///
/// Only rendered when the caller has languages to offer (getSwitcherLocales in
/// src/lib/locale.ts): the published ones once the switcher is switched on with
/// them, none before. So a language can be reached at its address while English
/// pages stay exactly as they were.
export function LanguageSwitcher({ locale, published, variant, last = false, withButton = false }: { locale: Locale; published: Locale[]; variant: "header" | "menu" | "overlay" | "footer"; last?: boolean; withButton?: boolean }) {
  const pathname = usePathname();
  const languages = ["en", ...published] as Locale[];
  /// The first link of the header's panel, where the down arrow from the trigger leads.
  const firstOther = languages.find((language) => language !== locale);
  const dropdown = variant === "header";
  const [open, setOpen] = useState(false);
  /// Opened by a press, the panel stays until it is closed by a press or a key: a pointer that
  /// leaves does not close it. Opened by hovering or by the keyboard's focus, it closes when
  /// the pointer or the focus leaves.
  const [pinned, setPinned] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const panelId = useId();
  const closeTimer = useRef<number | undefined>(undefined);
  /// Set by Escape: the focus that going back to the trigger gives must not open the panel again.
  const closedByKey = useRef(false);
  /// Set by the down arrow from the trigger while the panel is closed: the focus goes to the first
  /// link once the panel is on the screen. A hidden link cannot take the focus.
  const focusFirstLink = useRef(false);

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const close = () => {
    cancelClose();
    setPinned(false);
    setOpen(false);
  };
  /// As the delivered Media menu does: leaving closes a moment later, and coming back cancels it.
  const queueClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => { setPinned(false); setOpen(false); }, 120);
  };
  useEffect(() => cancelClose, []);

  // While the panel is on the screen, a press elsewhere closes it, pinned or not. A press inside
  // the panel follows its link.
  useEffect(() => {
    if (!dropdown || !open) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!(event.target instanceof Node) || !root.current?.contains(event.target)) {
        cancelClose();
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [dropdown, open]);
  useEffect(() => {
    if (!dropdown || !open || !focusFirstLink.current) return;
    focusFirstLink.current = false;
    firstLink.current?.focus();
  }, [dropdown, open]);

  const openOnFocus = () => {
    if (closedByKey.current) {
      closedByKey.current = false;
      return;
    }
    cancelClose();
    setOpen(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      closedByKey.current = true;
      close();
      trigger.current?.focus();
      // The trigger had the focus already, so no focus event follows to clear this.
      if (document.activeElement === trigger.current) closedByKey.current = false;
    } else if (event.key === "ArrowDown" && event.target === trigger.current) {
      event.preventDefault();
      cancelClose();
      if (open) firstLink.current?.focus();
      else {
        focusFirstLink.current = true;
        setOpen(true);
      }
    }
  };
  // React's blur is the DOM's focusout: it bubbles from the link or the trigger that lost the focus.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) close();
  };
  // A pointer that can hover opens the panel by hovering; on a touch screen the press alone does.
  const hoverOpens = () => typeof window === "undefined" || window.matchMedia("(hover: hover)").matches;
  const onTriggerFocus = (event: FocusEvent<HTMLButtonElement>) => {
    // The keyboard's focus opens the panel; a press that gives the focus does not, the click does.
    let byKeyboard = true;
    try { byKeyboard = event.target.matches(":focus-visible"); } catch { /* an older browser: as the keyboard */ }
    if (byKeyboard) openOnFocus();
  };
  const onTriggerClick = () => {
    // A press on a panel that a press opened closes it. A press while hovering keeps it open,
    // and it then stays until it is closed by a press or a key.
    if (open && pinned) close();
    else {
      cancelClose();
      setPinned(true);
      setOpen(true);
    }
  };

  return (
    <>
      {/* The switcher's stylesheet is a static file linked here, not bundled:
          only a page that shows the switcher asks for it, so every other page's
          CSS is untouched. React lifts the link into the head. */}
      {/* eslint-disable-next-line @next/next/no-css-tags -- deliberate, see above */}
      <link rel="stylesheet" href="/locales/language-switcher.css" precedence="kpd-lang" />
      {/* A plain labelled group, never a <nav>: it sits inside the site's navigation
          landmarks, and the delivered styles position nav elements themselves. */}
      <div
        ref={root}
        role="group"
        className={[
          "kpd-lang",
          `kpd-lang--${variant}`,
          // Which of the header's two words this is (see the head comment).
          dropdown ? (last ? "kpd-lang--last" : "kpd-lang--after-about") : "",
          dropdown && withButton ? "kpd-lang--with-button" : "",
          dropdown && open ? "is-open" : "",
        ].filter(Boolean).join(" ")}
        aria-label={t(locale, "nav.language")}
        onMouseEnter={dropdown && hoverOpens() ? () => { cancelClose(); setOpen(true); } : undefined}
        onMouseLeave={dropdown && hoverOpens() ? () => { if (!pinned) queueClose(); } : undefined}
        onBlur={dropdown ? onBlur : undefined}
        onKeyDown={dropdown ? onKeyDown : undefined}
      >
        {dropdown ? (
          <button
            ref={trigger}
            type="button"
            className="kpd-lang-trigger"
            aria-haspopup="true"
            aria-expanded={open}
            aria-controls={panelId}
            onFocus={onTriggerFocus}
            onClick={(event) => { event.preventDefault(); onTriggerClick(); }}
          >
            <span className="kpd-lang-label" {...nameLang(locale, locale)}>{localeName(locale, locale)}</span>
            <span className="kpd-lang-caret" aria-hidden="true" />
          </button>
        ) : null}
        <ul className="kpd-lang-list" id={dropdown ? panelId : undefined}>
          {languages.map((language, index) => (
            <li key={language} className="kpd-lang-item">
              {index ? <span className="kpd-lang-sep" aria-hidden="true" /> : null}
              {language === locale ? (
                <span className="kpd-lang-current" {...nameLang(locale, language)} aria-current="true">{localeName(locale, language)}</span>
              ) : (
                // A plain anchor on purpose: it must be a full page load, not a router navigation.
                <a ref={dropdown && language === firstOther ? firstLink : undefined} className="kpd-lang-link" {...nameLang(locale, language)} hrefLang={language} href={pageInLocale(pathname ?? "/", language)}>{localeName(locale, language)}</a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
