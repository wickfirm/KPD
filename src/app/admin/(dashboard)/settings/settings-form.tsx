"use client";

import { useActionState, useRef } from "react";
import { saveGlobalSettings, saveGlobalTranslation, type SiteSettingsFormState } from "../actions";
import type { FormRecipients } from "@/lib/site-contact";
import { TextStyleFields, type TextStyleValue } from "@/components/admin/text-style-fields";
import { useTranslationMode } from "@/components/admin/translation-mode";
import { settingsTextFields } from "@/components/admin/translation-fields";
import { languageNames, type Locale } from "@/lib/locales";

export type Settings = { global?: { email?: string; phone?: string; whatsapp?: string; newsletterNote?: string; newsletterHeading?: string; newsletterSubmitLabel?: string; footerDevelopmentsTitle?: string; footerCompanyTitle?: string; footerMediaTitle?: string; footerAboutLabel?: string; footerHistoryLabel?: string; footerInvestorLabel?: string; footerNewsLabel?: string; footerContactLabel?: string; footerTermsLabel?: string; footerPrivacyLabel?: string; footerCookiesLabel?: string; footerCopyright?: string; facebook?: string; x?: string; instagram?: string; youtube?: string; linkedin?: string; enquiryEnabled?: boolean; callEnabled?: boolean; whatsappEnabled?: boolean; enquiryLabel?: string; callLabel?: string; whatsappLabel?: string; headerCtaLabel?: string; headerCtaVisible?: boolean; popupEnabled?: boolean; formEmailsEnabled?: boolean; popupFrequency?: "every-page" | "session" | "day"; popupDelaySeconds?: number; popupInterests?: string[]; popupTitle?: string; popupIntro?: string; popupSubmitLabel?: string; popupNote?: string; recipients?: FormRecipients; typography?: { headings?: TextStyleValue; body?: TextStyleValue; ctas?: TextStyleValue } }; home?: { heroVideo?: string; introHeading?: string; introParagraphs?: string[]; developmentHeading?: string; contactHeading?: string; contactText?: string; experienceImages?: string[] }; newsListing?: { eyebrow?: string; heading?: string; intro?: string } };
const initialState: SiteSettingsFormState = {};

/// Shared contact and footer details only. Homepage content moved to its own
/// editor under Pages → Homepage, so editors find page content in Pages.
/// `lang` is the language tab: "en" is the settings themselves; "ar" or "ja"
/// is the same editor with the wording's translation in it. Contact details,
/// recipients, switches and typography are the same in every language.
export default function SettingsForm({ settings, lang = "en", englishId = "" }: { settings: Settings; lang?: Locale; englishId?: string }) {
  const translating = lang !== "en";
  const [state, formAction, pending] = useActionState(translating ? saveGlobalTranslation : saveGlobalSettings, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  useTranslationMode(formRef, { lang, englishId, textFields: settingsTextFields });
  const global = settings.global ?? {};
  const recipients = global.recipients ?? {};
  return <form ref={formRef} action={formAction}>{state.error ? <p className="cms-error">{state.error}</p> : null}
    <h1>Site settings</h1><p className="cms-muted">Shared contact details used across the site: the footer, the floating Enquiry / Call / WhatsApp buttons, the booking form and the Contact page. Leave a field empty to hide or disable that item. Homepage content lives under <strong>Pages → Homepage</strong>.</p>
    <h2 className="cms-form-heading">Contact</h2>
    <div className="cms-grid">
      <label className="cms-field"><span>Default form recipient email</span><input type="email" name="email" defaultValue={global.email ?? ""} placeholder="info@kpd.ae" /><small>Fallback when a specific form recipient below is blank.</small></label>
      <label className="cms-field"><span>Phone</span><input name="phone" defaultValue={global.phone ?? ""} placeholder="+971 4 388 3099" /><small>Shown on the Contact page and used by the Call button.</small></label>
      <label className="cms-field"><span>WhatsApp</span><input name="whatsapp" defaultValue={global.whatsapp ?? ""} placeholder="https://wa.me/97143883099" /><small>A wa.me link, or just the number with country code.</small></label>
    </div>
    <h2 className="cms-form-heading">Site-wide typography</h2>
    <p className="cms-muted">These controls apply to headings, body copy, and CTA labels across all public CMS pages. Leave font size blank to preserve the delivered design’s size.</p>
    <TextStyleFields prefix="typographyHeadings" value={global.typography?.headings} label="Headings" preserveDefault />
    <TextStyleFields prefix="typographyBody" value={global.typography?.body} label="Body copy" preserveDefault />
    <TextStyleFields prefix="typographyCtas" value={global.typography?.ctas} label="CTA labels" preserveDefault />
    <h2 className="cms-form-heading">Form delivery routing</h2>
    <p className="cms-muted">Every form submission is saved under Enquiries. Choose who is also emailed a copy of each form. A blank field uses the default recipient above; separate several addresses with commas.</p>
    <label className="cms-check"><input type="checkbox" name="formEmailsEnabled" defaultChecked={global.formEmailsEnabled !== false} /><span><strong>Email each submission to its recipient</strong><small>Sent through Resend. Untick to keep saving submissions without sending emails.</small></span></label>
    <div className="cms-grid">
      <label className="cms-field"><span>General enquiry</span><input type="email" multiple name="recipientEnquiry" defaultValue={recipients.enquiry ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Booking popup</span><input type="email" multiple name="recipientBooking" defaultValue={recipients.booking ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Floor-plan request</span><input type="email" multiple name="recipientFloorPlan" defaultValue={recipients.floorPlan ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Calculator eligibility</span><input type="email" multiple name="recipientCalculator" defaultValue={recipients.calculator ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Newsletter</span><input type="email" multiple name="recipientNewsletter" defaultValue={recipients.newsletter ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Property brochure</span><input type="email" multiple name="recipientBrochure" defaultValue={recipients.brochure ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>seven x seven landing page</span><input type="email" multiple name="recipientSevenXSeven" defaultValue={recipients.sevenXSeven ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Contact: Sales</span><input type="email" multiple name="recipientContactSales" defaultValue={recipients.contactSales ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Contact: Customer care</span><input type="email" multiple name="recipientContactCustomer" defaultValue={recipients.contactCustomer ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Contact: Channel partner</span><input type="email" multiple name="recipientContactChannel" defaultValue={recipients.contactChannel ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Contact: Careers</span><input type="email" multiple name="recipientContactCareers" defaultValue={recipients.contactCareers ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Contact: Press</span><input type="email" multiple name="recipientContactPress" defaultValue={recipients.contactPress ?? ""} placeholder={global.email || "info@kpd.ae"} /></label>
      <label className="cms-field"><span>Broker registration</span><input type="email" multiple name="recipientBrokerRegistration" defaultValue={recipients.brokerRegistration ?? ""} placeholder={global.email || "info@kpd.ae"} /><small>The Brokers page’s registration form. The uploaded documents are opened in Messages, not attached to the email.</small></label>
    </div>
    <h2 className="cms-form-heading">Header button</h2>
    <div className="cms-grid"><label className="cms-check"><input type="checkbox" name="headerCtaVisible" defaultChecked={global.headerCtaVisible !== false} /><span><strong>Show “Enquire now”</strong><small>The button in the header. It opens the enquiry popup.</small></span></label><label className="cms-field"><span>Button label</span><input name="headerCtaLabel" defaultValue={global.headerCtaLabel ?? "Enquire now"} /></label></div>
    <h2 className="cms-form-heading">Enquiry, Call &amp; WhatsApp</h2>
    <p className="cms-muted">Choose which floating contact actions visitors see. Empty phone or WhatsApp values also hide their action.</p>
    <div className="cms-grid">
      <label className="cms-check"><input type="checkbox" name="enquiryEnabled" defaultChecked={global.enquiryEnabled !== false} /><span><strong>Show Enquiry</strong><small>Opens the editable enquiry popup.</small></span></label>
      <label className="cms-check"><input type="checkbox" name="callEnabled" defaultChecked={global.callEnabled !== false} /><span><strong>Show Call</strong><small>Uses the phone number above.</small></span></label>
      <label className="cms-check"><input type="checkbox" name="whatsappEnabled" defaultChecked={global.whatsappEnabled !== false} /><span><strong>Show WhatsApp</strong><small>Uses the WhatsApp address above.</small></span></label>
    </div>
    <div className="cms-grid">
      <label className="cms-field"><span>Enquiry label</span><input name="enquiryLabel" defaultValue={global.enquiryLabel ?? "Enquiry"} /></label>
      <label className="cms-field"><span>Call label</span><input name="callLabel" defaultValue={global.callLabel ?? "Call"} /></label>
      <label className="cms-field"><span>WhatsApp label</span><input name="whatsappLabel" defaultValue={global.whatsappLabel ?? "WhatsApp"} /></label>
    </div>
    <h2 className="cms-form-heading">Enquiry popup</h2>
    <label className="cms-check"><input type="checkbox" name="popupEnabled" defaultChecked={global.popupEnabled !== false} /><span><strong>Enable enquiry popup</strong><small>Turn this off to stop the popup opening by itself. The Enquiry button still opens it.</small></span></label>
    <div className="cms-grid"><label className="cms-field"><span>How often it opens</span><select name="popupFrequency" defaultValue={global.popupFrequency ?? "every-page"}><option value="every-page">On every page</option><option value="session">Once each visit</option><option value="day">Once a day</option></select><small>On every page is the default. It opens again when someone moves to another page.</small></label><label className="cms-field"><span>Delay in seconds</span><input name="popupDelaySeconds" type="number" min={0} max={120} defaultValue={global.popupDelaySeconds ?? 5} /><small>How long to wait after the page loads. 0 opens it immediately.</small></label></div>
    <label className="cms-field"><span>Interested in options</span><textarea name="popupInterests" rows={8} defaultValue={(global.popupInterests ?? ["seven x seven", "Villa 174", "Villa 24", "Online Call", "Customer Experience Center Visit", "Investing", "Broker Partnership"]).join("\n")} /><small>One choice per line. This is the dropdown in the enquiry popup. Clear a line to remove that choice.</small></label>
    <div className="cms-grid"><label className="cms-field"><span>Heading</span><input name="popupTitle" defaultValue={global.popupTitle ?? "Start a conversation."} /></label><label className="cms-field"><span>Send button</span><input name="popupSubmitLabel" defaultValue={global.popupSubmitLabel ?? "Send enquiry"} /></label></div>
    <label className="cms-field"><span>Introduction</span><textarea name="popupIntro" rows={2} defaultValue={global.popupIntro ?? "Tell us about your property enquiry."} /></label>
    <label className="cms-field"><span>Confirmation note</span><textarea name="popupNote" rows={3} defaultValue={global.popupNote ?? "Our team will be in touch personally to discuss your enquiry."} /></label>
    <h2 className="cms-form-heading">Footer</h2>
    <p className="cms-muted">Every word of the footer can be changed here. Leave a field empty to keep the delivered wording; the links themselves stay on their pages.</p>
    <div className="cms-grid"><label className="cms-field"><span>Newsletter heading</span><input name="newsletterHeading" defaultValue={global.newsletterHeading ?? "Stay informed"} /></label><label className="cms-field"><span>Subscribe button text</span><input name="newsletterSubmitLabel" defaultValue={global.newsletterSubmitLabel ?? "Subscribe"} /><small>This is the button beside the email field. The design shows it in capitals.</small></label></div>
    <label className="cms-field"><span>Newsletter note</span><textarea name="newsletterNote" rows={3} defaultValue={global.newsletterNote ?? ""} placeholder="Project updates, market insights and Kasumigaseki Properties Development news. Sent sparingly." /><small>Shown under the sign-up box. The “privacy policy.” link is added after it, with a space.</small></label>
    <h3 className="cms-subheading">Link columns</h3>
    <div className="cms-grid">
      <label className="cms-field"><span>Developments column title</span><input name="footerDevelopmentsTitle" defaultValue={global.footerDevelopmentsTitle ?? "Developments"} /></label>
      <label className="cms-field"><span>Company column title</span><input name="footerCompanyTitle" defaultValue={global.footerCompanyTitle ?? "Company"} /></label>
      <label className="cms-field"><span>Media column title</span><input name="footerMediaTitle" defaultValue={global.footerMediaTitle ?? "Media"} /></label>
    </div>
    <div className="cms-grid">
      <label className="cms-field"><span>About Us link text</span><input name="footerAboutLabel" defaultValue={global.footerAboutLabel ?? "About Us"} /></label>
      <label className="cms-field"><span>History link text</span><input name="footerHistoryLabel" defaultValue={global.footerHistoryLabel ?? "History"} /></label>
      <label className="cms-field"><span>Investor Guide link text</span><input name="footerInvestorLabel" defaultValue={global.footerInvestorLabel ?? "Investor Guide"} /></label>
    </div>
    <div className="cms-grid">
      <label className="cms-field"><span>News link text</span><input name="footerNewsLabel" defaultValue={global.footerNewsLabel ?? "News & Updates"} /></label>
      <label className="cms-field"><span>Contact link text</span><input name="footerContactLabel" defaultValue={global.footerContactLabel ?? "Contact Us"} /></label>
    </div>
    <h3 className="cms-subheading">Legal row</h3>
    <div className="cms-grid">
      <label className="cms-field"><span>Terms link text</span><input name="footerTermsLabel" defaultValue={global.footerTermsLabel ?? "Terms and Conditions"} /></label>
      <label className="cms-field"><span>Privacy link text</span><input name="footerPrivacyLabel" defaultValue={global.footerPrivacyLabel ?? "Privacy"} /></label>
      <label className="cms-field"><span>Cookie link text</span><input name="footerCookiesLabel" defaultValue={global.footerCookiesLabel ?? "Cookie Policy"} /></label>
    </div>
    <label className="cms-field"><span>Copyright line</span><input name="footerCopyright" defaultValue={global.footerCopyright ?? "Kasumigaseki Properties Development © 2026"} /></label>
    <div className="cms-grid">
      <label className="cms-field"><span>Facebook</span><input type="url" name="facebook" defaultValue={global.facebook ?? ""} placeholder="https://www.facebook.com/…" /></label>
      <label className="cms-field"><span>X (Twitter)</span><input type="url" name="x" defaultValue={global.x ?? ""} placeholder="https://x.com/…" /></label>
      <label className="cms-field"><span>Instagram</span><input type="url" name="instagram" defaultValue={global.instagram ?? ""} placeholder="https://www.instagram.com/…" /></label>
      <label className="cms-field"><span>LinkedIn</span><input type="url" name="linkedin" defaultValue={global.linkedin ?? ""} placeholder="https://www.linkedin.com/company/…" /></label>
      <label className="cms-field"><span>YouTube</span><input type="url" name="youtube" defaultValue={global.youtube ?? ""} placeholder="https://www.youtube.com/…" /></label>
    </div>
    <div className="cms-actions"><button className="cms-btn" type="submit" disabled={pending}>{pending ? "Saving…" : translating ? `Save ${languageNames[lang]} translation` : "Save settings"}</button></div>
  </form>;
}
