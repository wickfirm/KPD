/// What the registration form of the Brokers page (/brokers) sends for what a
/// visitor filled in.
///
/// No field of the form is required (the user's decision of 15 Dec 2026): a
/// broker sends what they have. Only a form that says nothing at all is
/// refused, here and again by /api/contact (`contactRefusal`,
/// src/lib/submission-language.ts), which asks a registration for nothing
/// where every other form needs a name, an email and a message.

import { withDialCode } from "@/lib/phone";
import type { SubmissionDetail } from "@/lib/submissions";

export type RegistrationAnswers = {
  title: string;
  firstName: string;
  lastName: string;
  company: string;
  rera: string;
  market: string;
  website: string;
  email: string;
  /// As typed, without the dial code.
  phone: string;
  /// The country chosen beside the phone number.
  country: string;
  message: string;
  terms: boolean;
  authority: boolean;
  /// The documents the visitor attached: the name each is shown under on the
  /// Messages screen, and what stands for the file there.
  files: { label: string; value: string }[];
};

export type RegistrationDraft = {
  /// The contact person, or the company when no name was left; empty when neither was.
  name: string;
  email: string;
  /// With its dial code; empty when no number was left.
  phone: string;
  /// Empty when the visitor wrote nothing: the form's own wording is sent then.
  message: string;
  /// Every field the visitor filled in, in form order, so the Messages screen shows the form's own fields.
  details: SubmissionDetail[];
};

const CONSENT_LABELS = new Set(["Terms accepted", "Authorised to share the documents"]);

export function brokerRegistrationDraft(answers: RegistrationAnswers): RegistrationDraft {
  const text = (value: string) => value.trim();
  const person = [text(answers.firstName), text(answers.lastName)].filter(Boolean).join(" ");
  const phone = withDialCode(text(answers.phone), answers.country);
  const filled: [string, string][] = [
    ["Company / agency", text(answers.company)],
    ["RERA / ORN", text(answers.rera)],
    ["Market / country", text(answers.market)],
    ["Website", text(answers.website)],
    ...answers.files.map((file) => [file.label, text(file.value)] as [string, string]),
    ["Country", phone ? text(answers.country) : ""],
    ["Terms accepted", answers.terms ? "Yes" : ""],
    ["Authorised to share the documents", answers.authority ? "Yes" : ""],
  ];
  return {
    name: person ? [text(answers.title), person].filter(Boolean).join(" ") : text(answers.company),
    email: text(answers.email),
    phone,
    message: text(answers.message),
    details: filled.filter(([, value]) => value).map(([label, value]) => ({ label, value })),
  };
}

/// True when the visitor filled in nothing: no company, contact, email, phone,
/// message or document. The two checkboxes alone are not a registration.
export function registrationSaysNothing(draft: RegistrationDraft): boolean {
  return !draft.name && !draft.email && !draft.phone && !draft.message && !draft.details.some((detail) => !CONSENT_LABELS.has(detail.label));
}
