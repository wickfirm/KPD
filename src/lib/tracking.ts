// ── Tag Manager events (the paid media team builds triggers on these names) ──
// Every public form posts to /api/contact. When the server has accepted a
// submission, the form pushes ONE event to the data layer, so Tag Manager can
// count the form that was really sent. The container's own "form submit" event
// is not enough for that: it fires for every form on the site at the click,
// before anything is accepted, so a newsletter sign-up and a failed send count
// like an enquiry.
//
// Nothing personal is in the event: which form, its English type, the
// submission's id and the page's language. The names below are a contract with
// the paid media team: once their triggers use them, renaming one breaks their
// conversion counts.
//
// The forms the delivered script submits (site-cms.js: the newsletter, the
// enquiry pop-up, the floor-plan request and the calculator's eligibility form)
// push the same object from that script. tracking.test.ts fails if the two
// drift apart. No request or server imports: safe in client components.

import type { Locale } from "@/lib/locales";

export const FORM_SUCCESS_EVENT = "form_success";

/// Every form that announces itself. `other` is the delivered script's answer
/// for a mailto form it does not recognise; no such form is on the site today.
export const FORM_TYPES = ["enquiry", "brochure", "broker_registration", "newsletter", "booking", "floor_plan", "mortgage_eligibility", "sxs_register", "sxs_footer", "other"] as const;
export type FormType = (typeof FORM_TYPES)[number];

/// The five tabs of the Contact page's form, by their keys: the words on the
/// tabs are CMS content, the keys never change.
export type EnquiryType = "sales" | "customer" | "channel" | "job" | "press";

export type FormSuccessDetail = {
  form: FormType;
  /// The English inquiry type stored with the submission (the type Messages shows).
  inquiryType: string;
  /// What /api/contact answered with.
  submissionId?: string;
  locale: Locale;
  /// The Contact page's form only: the tab that was sent.
  enquiryType?: EnquiryType;
  /// The Contact page's sales tab only.
  enquirerType?: "client" | "broker";
  /// The brochure's development, or the choice of the seven x seven forms.
  interest?: string;
};

/// Every key the event can carry.
export const FORM_SUCCESS_KEYS = ["event", "form_type", "inquiry_type", "submission_id", "language", "enquiry_type", "enquirer_type", "interest"] as const;

/// The object that is pushed, without touching the window: pure, so that it is
/// tested in node. A key that has no value is left out.
export function formSuccessEvent(detail: FormSuccessDetail): Record<string, string> {
  const event: Record<string, string> = { event: FORM_SUCCESS_EVENT, form_type: detail.form, inquiry_type: detail.inquiryType };
  if (detail.submissionId) event.submission_id = detail.submissionId;
  event.language = detail.locale;
  if (detail.enquiryType) event.enquiry_type = detail.enquiryType;
  if (detail.enquirerType) event.enquirer_type = detail.enquirerType;
  if (detail.interest) event.interest = detail.interest;
  return event;
}

type TrackingWindow = Window & { dataLayer?: Record<string, unknown>[] };

/// Pushes the event to the data layer for Tag Manager. It never throws: tracking
/// must not be able to stop a form being sent. Where Tag Manager has not loaded
/// (yet, or at all), the event waits in the array until the container reads it.
export function trackFormSuccess(detail: FormSuccessDetail): void {
  try {
    const w = window as TrackingWindow;
    (w.dataLayer = w.dataLayer || []).push(formSuccessEvent(detail));
  } catch {
    // No window to push to (the form is already sent).
  }
}
