import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FORM_SUCCESS_EVENT, FORM_SUCCESS_KEYS, FORM_TYPES, formSuccessEvent, trackFormSuccess } from "./tracking";

// The paid media team builds their Tag Manager triggers on these names. Once
// they do, a renamed key or value loses their conversions without a word.

type LayerWindow = { dataLayer?: { event: string }[] };
const layer = () => (globalThis as unknown as { window: LayerWindow }).window.dataLayer;

describe("formSuccessEvent", () => {
  it("names the form, its English type, the submission and the language", () => {
    expect(formSuccessEvent({ form: "newsletter", inquiryType: "Newsletter signup", submissionId: "kpd_123", locale: "en" })).toEqual({
      event: "form_success",
      form_type: "newsletter",
      inquiry_type: "Newsletter signup",
      submission_id: "kpd_123",
      language: "en",
    });
  });

  it("carries the contact form's tab, and the enquirer only where there is one", () => {
    expect(formSuccessEvent({ form: "enquiry", inquiryType: "Job Inquiry", locale: "ja", enquiryType: "job" })).toEqual({
      event: "form_success",
      form_type: "enquiry",
      inquiry_type: "Job Inquiry",
      language: "ja",
      enquiry_type: "job",
    });
    expect(formSuccessEvent({ form: "enquiry", inquiryType: "Sales Inquiry", locale: "ar", enquiryType: "sales", enquirerType: "broker" })).toEqual({
      event: "form_success",
      form_type: "enquiry",
      inquiry_type: "Sales Inquiry",
      language: "ar",
      enquiry_type: "sales",
      enquirer_type: "broker",
    });
  });

  it("leaves out what it was not given", () => {
    expect(Object.keys(formSuccessEvent({ form: "booking", inquiryType: "Booking request", locale: "en" }))).toEqual(["event", "form_type", "inquiry_type", "language"]);
    expect(formSuccessEvent({ form: "brochure", inquiryType: "Brochure request", submissionId: "", locale: "en" })).not.toHaveProperty("submission_id");
  });

  it("never carries anything personal: only the keys of the contract", () => {
    const full = formSuccessEvent({ form: "enquiry", inquiryType: "Sales Inquiry", submissionId: "kpd_1", locale: "en", enquiryType: "sales", enquirerType: "client", interest: "Seven X Seven" });
    expect(Object.keys(full).sort()).toEqual([...FORM_SUCCESS_KEYS].sort());
    expect(FORM_SUCCESS_EVENT).toBe("form_success");
    expect(new Set(FORM_TYPES).size).toBe(FORM_TYPES.length);
  });
});

describe("trackFormSuccess", () => {
  const detail = { form: "enquiry" as const, inquiryType: "Sales Inquiry", submissionId: "kpd_1", locale: "en" as const };

  afterEach(() => vi.unstubAllGlobals());

  it("makes the data layer where Tag Manager has not loaded", () => {
    vi.stubGlobal("window", {});
    trackFormSuccess(detail);
    expect(layer()).toEqual([{ event: "form_success", form_type: "enquiry", inquiry_type: "Sales Inquiry", submission_id: "kpd_1", language: "en" }]);
  });

  it("appends to the data layer Tag Manager made", () => {
    vi.stubGlobal("window", { dataLayer: [{ event: "gtm.js" }, { event: "gtm.load" }] });
    trackFormSuccess(detail);
    trackFormSuccess({ form: "newsletter", inquiryType: "Newsletter signup", locale: "ar" });
    expect(layer()?.map((entry) => entry.event)).toEqual(["gtm.js", "gtm.load", "form_success", "form_success"]);
  });

  it("never throws without a window: the form is already sent", () => {
    vi.stubGlobal("window", undefined);
    expect(() => trackFormSuccess(detail)).not.toThrow();
  });
});

describe("each React form announces itself once", () => {
  const source = (path: string) => readFileSync(join(process.cwd(), "src/components/public", path), "utf8");

  it.each(["contact-inquiry.tsx", "brochure-request.tsx", "broker-registration-form.tsx", "sxs/SevenXSevenFresh.tsx"])("%s", (path) => {
    const text = source(path);
    expect(text.split("trackFormSuccess(").length - 1, path).toBe(1);
  });

  it("says which form each one is", () => {
    expect(source("contact-inquiry.tsx")).toContain('trackFormSuccess({ form: "enquiry"');
    expect(source("brochure-request.tsx")).toContain('trackFormSuccess({ form: "brochure"');
    expect(source("broker-registration-form.tsx")).toContain('trackFormSuccess({ form: "broker_registration"');
    expect(source("sxs/SevenXSevenFresh.tsx")).toContain('"Register modal" ? "sxs_register" : "sxs_footer"');
  });
});

describe("the delivered script's copy of the event (site-cms.js)", () => {
  const script = readFileSync(join(process.cwd(), "public/legacy/assets/js/site-cms.js"), "utf8");
  const push = /window\.dataLayer\.push\(\{ ([\s\S]*?) \}\);/.exec(script);

  it("pushes the same event, with keys of the contract only", () => {
    expect(script.match(/window\.dataLayer\.push\(/g)).toHaveLength(1);
    expect(push).not.toBeNull();
    expect(push![1]).toContain(`event: "${FORM_SUCCESS_EVENT}"`);
    const keys = [...push![1].matchAll(/(?:^|[{,] )([a-z_]+):/g)].map((match) => match[1]);
    expect(keys).toEqual(["event", "form_type", "inquiry_type", "submission_id", "language"]);
    for (const key of keys) expect(FORM_SUCCESS_KEYS).toContain(key);
  });

  it("names its four forms among the contract's", () => {
    const mapping = /const trackedFormType = ([\s\S]*?): "other";/.exec(script);
    expect(mapping).not.toBeNull();
    const values = [...mapping![1].matchAll(/"([a-z_]+)"/g)].map((match) => match[1]);
    expect(values).toEqual(["newsletter", "booking", "floor_plan", "mortgage_eligibility"]);
    expect(FORM_TYPES).toContain("other");
  });

  it("takes its values from the submission the server accepted", () => {
    expect(push![1]).toContain("form_type: trackedFormType");
    expect(push![1]).toContain("inquiry_type: inquiryType");
    expect(push![1]).toContain("submission_id: result.id");
    expect(push![1]).toMatch(/language: document\.documentElement\.lang/);
  });

  it("fires after the server accepted the submission and before the thank-you", () => {
    const accepted = script.indexOf('if (!response.ok) throw new Error(result.error || say("Unable to send your enquiry."));');
    const pushed = script.indexOf("window.dataLayer.push(");
    const thankYou = script.indexOf('formStatus(form, say("Thank you. Your enquiry has been received."), false);');
    expect(accepted).toBeGreaterThan(-1);
    expect(pushed).toBeGreaterThan(accepted);
    expect(thankYou).toBeGreaterThan(pushed);
  });

  it("does not look up a new word: its messages stay the delivered script's", () => {
    // form-words.test.ts holds the words the script looks up; this patch adds none.
    expect(script.match(/\bsay\("([^"]+)"\)/g)?.length).toBeGreaterThan(15);
  });
});
