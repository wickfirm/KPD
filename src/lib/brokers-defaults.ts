/// The Brokers page (/brokers): the company documents a brokerage registers
/// with, and the wording around its registration form. Saved as the
/// `broker-registration` block of the "brokers" static page, so the CMS is the
/// public source of truth once an editor saves it (Pages → Brokers).

/// What the registration is called in a submission: its inquiry type, shown on
/// the Messages screen, and matched without case or separators.
export const BROKER_REGISTRATION_TYPE = "Broker registration";
/// The form's routing key in Site settings → Form delivery routing.
export const BROKER_RECIPIENT_KEY = "brokerRegistration";

/// The page's introduction until an editor saves one (the hero block's intro copy).
export const brokersIntroDefault = "Register your brokerage with Kasumigaseki Properties Development. Complete the form below and upload the company documents listed.";

export type BrokerDocument = { name: string; optional: boolean };

export type BrokerRegistrationContent = {
  documentsKicker: string;
  documentsHeading: string;
  documentsNote: string;
  /// One document per entry, in the order shown. "(if applicable)" or
  /// "(optional)" at the end makes that document optional in the form.
  documents: string[];
  formHeading: string;
  /// The button in the hero that jumps to the form.
  formCtaLabel: string;
  messagePrompt: string;
  contactHeading: string;
  contactText: string;
  /// A link is written as [label](/path).
  termsText: string;
  authorityText: string;
  submitLabel: string;
};

export const brokerRegistrationDefaults: BrokerRegistrationContent = {
  documentsKicker: "Registration",
  documentsHeading: "Required Company Registration Documents",
  documentsNote: "Upload a clear, complete copy of each document with your registration. PDF, JPG or PNG, up to 4 MB each.",
  documents: [
    "Trade License / Commercial License",
    "RERA Registration Certificate",
    "RERA Broker Card of the authorized signatory",
    "VAT Registration Certificate or Letter of Undertaking",
    "Power of Attorney (if applicable)",
    "Memorandum of Association (MOA)",
    "Passport copies of the company owner and authorized signatory",
    "Visa copies of the company owner and authorized signatory",
    "Emirates ID copies of the company owner and authorized signatory",
    "Company bank details on the bank's letterhead",
  ],
  formHeading: "Register your brokerage",
  formCtaLabel: "Register now",
  messagePrompt: "Anything our team should know about your brokerage.",
  contactHeading: "Questions about registering?",
  contactText: "Write to us or call, and our team will help with your registration.",
  termsText: "I have read and agree to Kasumigaseki Properties Development's [Terms and Conditions](/terms) and [Privacy Policy](/privacy-policy).",
  authorityText: "I am authorised to register this company and to share these documents, including the personal details of its owner and authorized signatory.",
  submitLabel: "Submit registration",
};

function text(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function lines(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const parsed = value.map((item) => typeof item === "string" ? item.trim() : "").filter(Boolean);
  return parsed.length ? parsed : fallback;
}

/// Safely accepts the saved block while keeping a usable page should a value
/// be cleared or restored from an older version.
export function mergeBrokerRegistrationContent(value: unknown): BrokerRegistrationContent {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const defaults = brokerRegistrationDefaults;
  return {
    documentsKicker: text(source.documentsKicker, defaults.documentsKicker),
    documentsHeading: text(source.documentsHeading, defaults.documentsHeading),
    documentsNote: text(source.documentsNote, defaults.documentsNote),
    documents: lines(source.documents, defaults.documents),
    formHeading: text(source.formHeading, defaults.formHeading),
    formCtaLabel: text(source.formCtaLabel, defaults.formCtaLabel),
    messagePrompt: text(source.messagePrompt, defaults.messagePrompt),
    contactHeading: text(source.contactHeading, defaults.contactHeading),
    contactText: text(source.contactText, defaults.contactText),
    termsText: text(source.termsText, defaults.termsText),
    authorityText: text(source.authorityText, defaults.authorityText),
    submitLabel: text(source.submitLabel, defaults.submitLabel),
  };
}

/// The documents as the form offers them: required, unless marked as needed only in some cases.
export function brokerDocuments(content: BrokerRegistrationContent): BrokerDocument[] {
  return content.documents.map((name) => ({ name, optional: /\(\s*(?:if applicable|optional)\s*\)\s*$/i.test(name) }));
}
