import type { AboutContent } from "@/lib/about-defaults";
import { textStyleProps } from "@/lib/text-style";
import Link from "next/link";
import { emphasisNodes } from "@/lib/emphasis";
import { sectionFilter } from "@/lib/section-visibility";
import { loadHiddenSections } from "@/lib/section-visibility-store";
import { pickLegacyGalleryLight, type LegacyContent, type LegacyMilestone } from "@/lib/legacy-defaults";
import type { ContactDetails, StaticBlock } from "@/lib/static-blocks";
import { AboutMain } from "./about-page";
import { LegacyMain } from "./legacy-page";
import { ContactInquiry } from "./contact-inquiry";
import { BrokerRegistrationForm } from "./broker-registration-form";
import { contactInquiryDefaults, mergeContactInquiryContent } from "@/lib/contact-inquiry-content";
import { builtInLabel } from "@/lib/built-in-label";
import { brokersIntroDefault, mergeBrokerRegistrationContent } from "@/lib/brokers-defaults";
import { SiteShellHeader } from "./site-shell-header";
import { SiteShellFooter } from "./site-shell-footer";
import { DeliveredScripts, DeliveredEarlyScripts } from "./delivered-scripts";
import { DeliveredBodyClass } from "./delivered-body-class";
import { getLocale } from "@/lib/locale";
import { arrowGlyph, localeHref } from "@/lib/locales";
import { t } from "@/lib/i18n";

// The About, Legacy, Contact and Brokers pages. Shared by the public routes and the
// admin unsaved-changes preview so both render identically.

const preview = (note?: string) => note ? <div role="status" style={{ position: "fixed", insetInline: 0, bottom: 0, zIndex: 9999, padding: "10px 16px", background: "#14241f", color: "#fff", font: "600 13px/1.4 system-ui, sans-serif", textAlign: "center" }}>{note}</div> : null;

export async function AboutView({ blocks, previewNote }: { blocks: StaticBlock[]; previewNote?: string }) {
  const locale = await getLocale();
  const hero = blocks.find((block) => block.type === "hero");
  const about = blocks.find((block) => block.type === "about") as (StaticBlock & AboutContent) | undefined;
  const content: AboutContent = {
    eyebrow: hero?.eyebrow as string | undefined,
    heading: hero?.heading,
    headingStyle: hero?.headingStyle as AboutContent["headingStyle"],
    heroText: hero?.text,
    heroTextStyle: hero?.textStyle as AboutContent["heroTextStyle"],
    heroImage: hero?.image,
    story: blocks.filter((block) => block.type === "paragraph").map((block) => block.text).filter((text): text is string => Boolean(text)),
    ...(about ?? {}),
  };
  return <>
    {preview(previewNote)}
    <DeliveredBodyClass bodyClass="home-development-page about-design-page" />
    <SiteShellHeader />
    <AboutMain content={content} hidden={await loadHiddenSections("about")} locale={locale} />
    <SiteShellFooter />
    <DeliveredEarlyScripts />
    <DeliveredScripts bodyClass="home-development-page about-design-page" />
  </>;
}

export async function LegacyView({ blocks, previewNote }: { blocks: StaticBlock[]; previewNote?: string }) {
  const locale = await getLocale();
  const hero = blocks.find((block) => block.type === "hero");
  const timeline = blocks.find((block) => block.type === "legacy") as (StaticBlock & { timeline?: LegacyMilestone[] }) | undefined;
  const content: LegacyContent = { ...pickLegacyGalleryLight(timeline), eyebrow: hero?.eyebrow as string | undefined, heading: hero?.heading, text: hero?.text, image: hero?.image, headingStyle: hero?.headingStyle as LegacyContent["headingStyle"], textStyle: hero?.textStyle as LegacyContent["textStyle"], timeline: timeline?.timeline, ctaLabel: timeline?.ctaLabel as string | undefined, ctaUrl: timeline?.ctaUrl as string | undefined, ctaVisible: timeline?.ctaVisible as boolean | undefined };
  return <>
    {preview(previewNote)}
    <DeliveredBodyClass bodyClass="home-development-page legacy-design-page" />
    <SiteShellHeader />
    <LegacyMain content={content} hidden={await loadHiddenSections("legacy")} locale={locale} />
    <SiteShellFooter />
    <DeliveredEarlyScripts />
    <DeliveredScripts bodyClass="home-development-page legacy-design-page" />
  </>;
}

/// `englishBlocks` is the page as it is in English. On another language's page
/// the form shows a choice in that language and posts the English entry, so
/// it needs both.
export async function ContactView({ blocks, contact, previewNote, englishBlocks }: { blocks: StaticBlock[]; contact: ContactDetails; previewNote?: string; englishBlocks?: StaticBlock[] }) {
  const hero = blocks.find((block) => block.type === "hero") ?? {};
  const inquiryForm = blocks.find((block) => block.type === "contact-form");
  const inquiryCopy = mergeContactInquiryContent(inquiryForm);
  const [shownSections, locale] = await Promise.all([loadHiddenSections("contact"), getLocale()]);
  const shown = sectionFilter(shownSections);
  return <>
    {preview(previewNote)}
    <DeliveredBodyClass bodyClass="home-development-page kpd-page contact-page" />
    <SiteShellHeader />
<main id="top" className="contact-main g21">
      {shown("hero") ? <section className="g21-hero" aria-labelledby="g21-contact-title">
        <div className="g21-wrap">
          <nav className="g21-crumbs g21-cap" aria-label={t(locale, "breadcrumb.label")}><Link href={localeHref("/", locale)}>{t(locale, "nav.home")}</Link><span aria-hidden="true">/</span><span aria-current="page">{(hero.eyebrow as string) || t(locale, "nav.contact")}</span></nav>
          <div className="g21-title g21-title--contact">
            <h1 id="g21-contact-title" style={textStyleProps(hero.headingStyle as AboutContent["headingStyle"])}>{emphasisNodes((hero.heading as string) || t(locale, "nav.contact"))}</h1>
            <div>
              {hero.text ? <p className="g21-lede" style={textStyleProps(hero.textStyle as AboutContent["heroTextStyle"])}>{hero.text as string}</p> : null}
              {contact.phone || contact.email ? <div className="g21-quick">
                {contact.phone ? <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}><span className="g21-cap">{builtInLabel(locale, inquiryCopy.quickCallLabel, contactInquiryDefaults.quickCallLabel, "contactLabels.call")}</span><b>{contact.phone}</b></a> : null}
                {contact.email ? <a href={`mailto:${contact.email}`}><span className="g21-cap">{builtInLabel(locale, inquiryCopy.quickEmailLabel, contactInquiryDefaults.quickEmailLabel, "news.email")}</span><b>{contact.email}</b></a> : null}
              </div> : null}
            </div>
          </div>
        </div>
      </section> : null}
      {shown("form") ? <section className="g21-contact-sec" id="experience-center" aria-label={t(locale, "contact.inquiry")}>
        <ContactInquiry locale={locale} email={contact.email} phone={contact.phone} website={contact.website} image={hero.image as string | undefined} content={inquiryForm} english={englishBlocks?.find((block) => block.type === "contact-form")} />
      </section> : null}
    </main>
    <SiteShellFooter />
    <DeliveredEarlyScripts />
    <DeliveredScripts bodyClass="home-development-page kpd-page contact-page" />
  </>;
}

/// The Brokers page (/brokers): the company documents a brokerage registers
/// with, and the registration form. `englishBlocks` is the page as it is in
/// English: on another language's page the form shows each document in that
/// language and posts its English name, so it needs both. On the English page
/// the names posted are the page's own saved ones (until 18 Dec 2026 the form
/// posted the designed names there, so a document renamed in the CMS kept its
/// old name in Messages).
export async function BrokersView({ blocks, contact, previewNote, englishBlocks }: { blocks: StaticBlock[]; contact: ContactDetails; previewNote?: string; englishBlocks?: StaticBlock[] }) {
  const hero = blocks.find((block) => block.type === "hero") ?? {};
  const registration = mergeBrokerRegistrationContent(blocks.find((block) => block.type === "broker-registration"));
  const english = englishBlocks ? mergeBrokerRegistrationContent(englishBlocks.find((block) => block.type === "broker-registration")) : registration;
  const [shownSections, locale] = await Promise.all([loadHiddenSections("brokers"), getLocale()]);
  const shown = sectionFilter(shownSections);
  const title = (hero.heading as string) || t(locale, "nav.brokerRegistration");
  const tel = (contact.phone || "").replace(/[^\d+]/g, "");
  // One folder in storage for the documents this page view uploads (src/lib/attachments.ts).
  const uploadGroup = crypto.randomUUID();
  return <>
    {preview(previewNote)}
    <DeliveredBodyClass bodyClass="home-development-page kpd-page brokers-page" />
    <SiteShellHeader />
    <main id="top" className="brokers-main g21">
      {shown("hero") ? <section className="g21-hero" aria-labelledby="brokers-title">
        <div className="g21-wrap">
          <nav className="g21-crumbs g21-cap" aria-label={t(locale, "breadcrumb.label")}><Link href={localeHref("/", locale)}>{t(locale, "nav.home")}</Link><span aria-hidden="true">/</span><span aria-current="page">{(hero.eyebrow as string) || t(locale, "nav.brokerRegistration")}</span></nav>
          <div className="g21-title">
            <h1 id="brokers-title" style={textStyleProps(hero.headingStyle as AboutContent["headingStyle"])}>{emphasisNodes(title)}</h1>
            <div>
              {hero.text || shown("form") ? <p className="g21-lede" style={textStyleProps(hero.textStyle as AboutContent["heroTextStyle"])}>{(hero.text as string) || brokersIntroDefault}</p> : null}
              {shown("form") ? <div className="g21-ctas"><a className="g21-btn" href="#broker-registration">{registration.formCtaLabel} <span className="g21-ar" aria-hidden="true">{arrowGlyph(locale, "→")}</span></a></div> : null}
            </div>
          </div>
          {hero.image ? <figure className="g21-hero-img"><img src={hero.image as string} alt="" /></figure> : null}
        </div>
      </section> : null}
      {shown("documents") ? <section className="g21-pad g21-band" id="broker-documents" aria-labelledby="brokers-docs-title">
        <div className="g21-wrap g21-faq">
          <div>
            {registration.documentsKicker ? <span className="g21-cap">{registration.documentsKicker}</span> : null}
            <h2 id="brokers-docs-title">{emphasisNodes(registration.documentsHeading)}</h2>
            {registration.documentsNote ? <p className="g21-muted">{registration.documentsNote}</p> : null}
          </div>
          <ol className="g21-docs">
            {registration.documents.map((name, index) => <li key={`${index}-${name}`}><span className="g21-docs__n" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><span>{name}</span></li>)}
          </ol>
        </div>
      </section> : null}
      {shown("form") ? <section className="g21-contact-sec" id="broker-registration" aria-labelledby="brokers-form-title">
        <div className="g21-wrap g21-contact">
          <aside className="g21-ec-card g21-br-card">
            <div className="g21-ec-body">
              <h2>{registration.contactHeading}</h2>
              <p>{registration.contactText}</p>
              {contact.email || tel ? <div className="g21-ctas">
                {contact.email ? <a className="g21-btn" href={`mailto:${contact.email}`}>{contact.email}</a> : null}
                {tel ? <a className="g21-btn g21-btn--line" href={`tel:${tel}`}>{contact.phone}</a> : null}
              </div> : null}
            </div>
          </aside>
          <div className="g21-cform">
            <h2 className="g21-cf-h" id="brokers-form-title">{registration.formHeading}</h2>
            <BrokerRegistrationForm locale={locale} content={registration} english={english} group={uploadGroup} />
          </div>
        </div>
      </section> : null}
    </main>
    <SiteShellFooter />
    <DeliveredEarlyScripts />
    <DeliveredScripts bodyClass="home-development-page kpd-page brokers-page" />
  </>;
}
