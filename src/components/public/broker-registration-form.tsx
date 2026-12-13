"use client";

import { FormEvent, useState } from "react";
import { brokerDocuments, BROKER_RECIPIENT_KEY, BROKER_REGISTRATION_TYPE, type BrokerRegistrationContent } from "@/lib/brokers-defaults";
import { MAX_DOCUMENT_BYTES } from "@/lib/attachments";
import { arrowGlyph, localeHref, type Locale } from "@/lib/locales";
import { formMessage, t } from "@/lib/i18n";
import { dialCodeLabel, looksLikePhone, PHONE_COUNTRIES, withDialCode } from "@/lib/phone";

/// The registration form of the Brokers page (/brokers): the company's details,
/// the contact person's, one upload per required document, and consent.
///
/// The documents go to /api/brokers/document one per request (Vercel refuses a
/// body over 4.5 MB) and come back as references. Everything is then posted to
/// /api/contact like the other forms, as a "Broker registration" that is kept in
/// Messages and not sent to Salesforce (src/lib/salesforce.ts).
///
/// `content` is the page's wording in the visitor's language; `english` is the
/// same in English. What the form posts is always taken from the English: the
/// name of each document, which the Messages screen shows.

/// CMS text with [label](/path) links (the consent lines). Same rule as the
/// Contact form's: only site paths and http(s) links become links, and a site
/// path keeps the page's language.
function linked(value: string, locale: Locale) {
  return value.split(/(\[[^\]]+\]\([^)\s]+\))/g).map((part, index) => {
    const match = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (!match || !(/^\/(?!\/)/.test(match[2]) || /^https?:\/\//i.test(match[2]))) return part;
    return <a key={index} href={localeHref(match[2], locale)}>{match[1]}</a>;
  });
}

/// By the file's name: the server checks the file's first bytes.
const isDocumentFile = (name: string) => /\.(pdf|jpe?g|png)$/i.test(name);

export function BrokerRegistrationForm({ locale, content, english, group }: { locale: Locale; content: BrokerRegistrationContent; english: BrokerRegistrationContent; group: string }) {
  const documents = brokerDocuments(content);
  const postedNames = brokerDocuments(english).map((document) => document.name);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [fileNames, setFileNames] = useState<Record<number, string>>({});
  const [country, setCountry] = useState<string>(PHONE_COUNTRIES[0]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // React nulls event.currentTarget after the handler yields — capture the
    // form synchronously so it can be reset after the request resolves.
    const form = event.currentTarget;
    const data = new FormData(form);
    const get = (key: string) => String(data.get(key) || "").trim();
    const name = [get("Title"), get("First Name"), get("Last Name")].filter(Boolean).join(" ");
    if (!looksLikePhone(get("Phone"))) {
      setStatus(formMessage(locale, "Please enter a valid phone number.", "form.invalidPhone"));
      return;
    }
    const files = documents.map((_, index) => {
      const entry = data.get(`Document ${index + 1}`);
      return entry instanceof File && entry.size > 0 ? entry : null;
    });
    // Checked here too, in the visitor's language, before anything is sent.
    for (const [index, file] of files.entries()) {
      if (!file) continue;
      const problem = file.size > MAX_DOCUMENT_BYTES ? "form.documentTooLarge" : !isDocumentFile(file.name) ? "form.documentType" : "";
      if (problem) {
        setStatus(t(locale, problem, { name: documents[index].name }));
        return;
      }
    }
    setPending(true);
    try {
      const uploaded: { label: string; value: string }[] = [];
      for (const [index, file] of files.entries()) {
        if (!file) continue;
        setStatus(formMessage(locale, "Uploading your documents…", "form.uploadingDocuments"));
        const uploadForm = new FormData();
        uploadForm.append("file", file);
        uploadForm.append("group", group);
        uploadForm.append("index", String(index + 1));
        const uploadResponse = await fetch("/api/brokers/document", { method: "POST", body: uploadForm });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok || typeof uploadResult.ref !== "string") {
          throw new Error((locale === "en" ? uploadResult.error : "") || formMessage(locale, "A document could not be uploaded. Please try again.", "form.documentUploadFailed"));
        }
        uploaded.push({ label: postedNames[index] ?? documents[index].name, value: uploadResult.ref });
      }
      setStatus(formMessage(locale, "Sending your registration…", "form.sendingRegistration"));
      // Every field the visitor filled in, in form order, so the Messages screen shows the form's own fields.
      const answers: [string, string][] = [
        ["Company / agency", get("Company / Agency")],
        ["RERA / ORN", get("RERA / ORN")],
        ["Market / country", get("Market / Country")],
        ["Website", get("Website")],
        ...uploaded.map((entry) => [entry.label, entry.value] as [string, string]),
        ["Country", get("Country")],
        ["Terms accepted", "Yes"],
        ["Authorised to share the documents", "Yes"],
      ];
      const details = answers.filter(([, value]) => value).map(([label, value]) => ({ label, value }));
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email: get("Email"), phone: withDialCode(get("Phone"), get("Country")), interest: BROKER_REGISTRATION_TYPE, inquiryType: BROKER_REGISTRATION_TYPE, recipientKey: BROKER_RECIPIENT_KEY, sourcePage: localeHref("/brokers", locale), message: get("Message") || `${BROKER_REGISTRATION_TYPE} (no message left).`, details, ...(locale === "en" ? {} : { visitorLanguage: locale }) }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || formMessage(locale, "We could not send your registration. Please try again.", "form.registrationFailed"));
      form.reset();
      setFileNames({});
      setCountry(PHONE_COUNTRIES[0]);
      setStatus(formMessage(locale, "Thank you. Your registration has been received.", "form.registrationReceived"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : formMessage(locale, "We could not send your registration. Please try again.", "form.registrationFailed"));
    } finally {
      setPending(false);
    }
  }

  return <form className="g21-form" onSubmit={submit}>
    <fieldset className="g21-grp"><legend className="g21-cap">{t(locale, "form.companyDetails")}</legend>
      <div className="g21-row">
        <label className="g21-fld"><span>{t(locale, "form.companyAgency")}</span><input name="Company / Agency" type="text" autoComplete="organization" required /></label>
        <label className="g21-fld"><span>{t(locale, "form.reraNumber")}</span><input name="RERA / ORN" type="text" required /></label>
      </div>
      <div className="g21-row">
        <label className="g21-fld"><span>{t(locale, "form.marketCountry")}</span><input name="Market / Country" type="text" autoComplete="country-name" /></label>
        <label className="g21-fld"><span>{t(locale, "form.website")}</span><input name="Website" type="url" placeholder="https://" /></label>
      </div>
    </fieldset>

    <fieldset className="g21-grp"><legend className="g21-cap">{t(locale, "form.yourDetails")}</legend>
      <div className="g21-row g21-row--title">
        <label className="g21-fld"><span>{t(locale, "form.title")}</span><select name="Title">{(["Mr.", "Ms.", "Mrs.", "Dr."] as const).map((title) => <option key={title} {...(locale === "en" ? {} : { value: title })}>{title === "Mr." ? t(locale, "form.mr") : title === "Ms." ? t(locale, "form.ms") : title === "Mrs." ? t(locale, "form.mrs") : t(locale, "form.dr")}</option>)}</select></label>
        <label className="g21-fld"><span>{t(locale, "form.firstName")}</span><input name="First Name" type="text" autoComplete="given-name" required /></label>
        <label className="g21-fld"><span>{t(locale, "form.lastName")}</span><input name="Last Name" type="text" autoComplete="family-name" required /></label>
      </div>
      <div className="g21-row">
        <label className="g21-fld"><span>{t(locale, "form.email")}</span><input name="Email" type="email" autoComplete="email" required /></label>
        <div className="g21-fld"><span id="broker-phone-label">{t(locale, "form.phone")}</span><span className="g21-phone">
          <span className="g21-dial"><b aria-hidden="true">{dialCodeLabel(country)}</b><select name="Country" aria-label={t(locale, "form.countryCode")} value={country} onChange={(event) => setCountry(event.target.value)}>{PHONE_COUNTRIES.map((option) => <option key={option}>{option}</option>)}</select></span>
          <input name="Phone" type="tel" inputMode="tel" autoComplete="tel-national" aria-labelledby="broker-phone-label" required />
        </span></div>
      </div>
    </fieldset>

    <fieldset className="g21-grp" id="broker-documents"><legend className="g21-cap">{content.documentsHeading}</legend>
      <p className="g21-muted">{content.documentsNote}</p>
      <div className="g21-uploads">
        {documents.map((document, index) => <div className="g21-fld" key={`${index}-${document.name}`}>
          <span>{index + 1}. {document.name}</span>
          <label className="g21-file">
            <input type="file" name={`Document ${index + 1}`} accept=".pdf,.jpg,.jpeg,.png" required={!document.optional} onChange={(event) => setFileNames((names) => ({ ...names, [index]: event.target.files?.[0]?.name ?? "" }))} />
            <b>{t(locale, "form.chooseFile")}</b><span>{fileNames[index] || t(locale, "form.documentFile")}</span>
          </label>
        </div>)}
      </div>
    </fieldset>

    <label className="g21-fld"><span>{t(locale, "form.message")}</span><textarea name="Message" placeholder={content.messagePrompt}></textarea></label>

    <div className="g21-consent">
      <label className="g21-chk"><input type="checkbox" name="Terms" required /><span>{linked(content.termsText, locale)}</span></label>
      <label className="g21-chk"><input type="checkbox" name="Authority" required /><span>{linked(content.authorityText, locale)}</span></label>
    </div>
    <button className="g21-btn g21-submit" type="submit" disabled={pending}>{content.submitLabel} <span className="g21-ar" aria-hidden="true">{arrowGlyph(locale, "→")}</span></button>
    {status ? <p className="g21-form-status" role="status">{status}</p> : null}
  </form>;
}
