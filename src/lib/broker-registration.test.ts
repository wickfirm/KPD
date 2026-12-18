import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { attachmentObjectKey, extraDocumentIndex, MAX_DOCUMENTS, MAX_EXTRA_DOCUMENTS, MAX_LISTED_DOCUMENTS } from "./attachments";
import { brokerRegistrationDefaults, mergeBrokerRegistrationContent } from "./brokers-defaults";
import { brokerRegistrationDraft, documentField, extraDocumentField, registrationSaysNothing, registrationUploads } from "./broker-registration";
import { contactError, contactRefusal } from "./submission-language";

// The form's field for anything else a broker sends, such as a signed
// agreement (client feedback, 18 Dec 2026): one name, two uploads, both
// downloaded from the message like the listed documents.
describe("the form's additional documents field", () => {
  const pdf = (name: string) => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], name, { type: "application/pdf" }));
    return (form.get("file") as File);
  };
  const picked = (entries: Record<string, string>) => {
    const data = new FormData();
    for (const [field, name] of Object.entries(entries)) data.set(field, pdf(name));
    return data;
  };
  const group = "1b4e6a2c-9f3d-4c5b-8a7e-0f1e2d3c4b5a";

  it("is one field with two uploads, named in the CMS; an empty name takes it off the form", () => {
    expect(brokerRegistrationDefaults.extraDocumentsLabel).toBe("Additional documents");
    expect(MAX_EXTRA_DOCUMENTS).toBe(2);
    // An older saved block has the standard name; a saved empty name is the editor hiding the field.
    expect(mergeBrokerRegistrationContent({ formHeading: "Register" }).extraDocumentsLabel).toBe("Additional documents");
    expect(mergeBrokerRegistrationContent({ extraDocumentsLabel: "  " }).extraDocumentsLabel).toBe("");
    expect(mergeBrokerRegistrationContent({ extraDocumentsLabel: " Signed agreement " }).extraDocumentsLabel).toBe("Signed agreement");
  });

  it("stores its two files where no listed document is numbered", () => {
    expect(extraDocumentIndex(1)).toBe(MAX_DOCUMENTS);
    expect(extraDocumentIndex(2)).toBe(MAX_DOCUMENTS - 1);
    for (const number of [0, 3, 1.5, Number.NaN]) expect(extraDocumentIndex(number)).toBeNull();
    for (const number of [1, 2]) expect(attachmentObjectKey(group, extraDocumentIndex(number)!, "pdf")).toMatch(new RegExp(`/${MAX_DOCUMENTS + 1 - number}\\.pdf$`));
    expect(MAX_LISTED_DOCUMENTS).toBe(MAX_DOCUMENTS - MAX_EXTRA_DOCUMENTS);
  });

  it("lists the files in the form's order, each under its own number and its English name", () => {
    const data = picked({ [documentField(0)]: "licence.pdf", [documentField(2)]: "moa.pdf", [extraDocumentField(2)]: "agreement.pdf" });
    const uploads = registrationUploads({ data, documents: ["رخصة تجارية", "بطاقة وسيط", "MOA"], postedNames: ["Trade License", "RERA Card", "MOA"], extraLabel: "مستندات إضافية", extraPosted: "Additional documents" });
    expect(uploads.map(({ number, posted, shown }) => [number, posted, shown])).toEqual([
      [1, "Trade License", "رخصة تجارية"],
      [3, "MOA", "MOA"],
      [39, "Additional documents 2", "مستندات إضافية"],
    ]);
  });

  it("is not on the form while its name is empty", () => {
    const data = picked({ [extraDocumentField(1)]: "agreement.pdf" });
    expect(registrationUploads({ data, documents: [], postedNames: [], extraLabel: "", extraPosted: "" })).toEqual([]);
  });

  it("makes a registration by itself, as a listed document does", () => {
    expect(registrationSaysNothing(brokerRegistrationDraft({ ...leftBlank, files: [{ label: "Additional documents 1", value: "attachment:brokers/2026/12/x/40.pdf" }] }))).toBe(false);
    expect(contactRefusal({ registration: true, name: "", email: "", phone: null, message: "", details: [{ label: "Signed agreement 1", value: "attachment:brokers/2026/12/x/40.pdf" }] })).toBeNull();
  });

  it("is two uploads in the page, and neither is required", () => {
    const source = readFileSync(join(process.cwd(), "src/components/public/broker-registration-form.tsx"), "utf8");
    // One upload for each of the field's two numbers (MAX_EXTRA_DOCUMENTS), inside the block shown only when the field is named.
    expect(source).toMatch(/\{extraLabel \? <div className="g21-fld g21-extra"/);
    expect(source).toMatch(/Array\.from\(\{ length: MAX_EXTRA_DOCUMENTS \}[\s\S]*?name=\{extraDocumentField\(number\)\}/);
    expect((source.match(/name=\{extraDocumentField\(number\)\}/g) ?? []).length).toBe(1);
  });
});

const leftBlank = {
  title: "Mr.",
  firstName: "",
  lastName: "",
  company: "",
  rera: "",
  market: "",
  website: "",
  email: "",
  phone: "",
  country: "United Arab Emirates (+971)",
  message: "",
  terms: false,
  authority: false,
  files: [],
};

describe("the Brokers page's registration form asks for nothing", () => {
  it("has no required field in the browser either", () => {
    const form = readFileSync(join(process.cwd(), "src/components/public/broker-registration-form.tsx"), "utf8");
    const controls = form.match(/<(?:input|select|textarea)\b[^>]*>/g) ?? [];
    expect(controls.length).toBeGreaterThan(10);
    for (const control of controls) expect(control).not.toMatch(/\srequired\b/);
  });

  it("sends a registration that holds only an email address", () => {
    const draft = brokerRegistrationDraft({ ...leftBlank, email: " broker@example.com " });
    expect(draft).toEqual({ name: "", email: "broker@example.com", phone: "", message: "", details: [] });
    expect(registrationSaysNothing(draft)).toBe(false);
  });

  it("names the company when no contact person was left, and the person with their title otherwise", () => {
    expect(brokerRegistrationDraft({ ...leftBlank, company: " Acme Realty " }).name).toBe("Acme Realty");
    expect(brokerRegistrationDraft({ ...leftBlank, firstName: " Sam ", lastName: "Lee" }).name).toBe("Mr. Sam Lee");
    expect(brokerRegistrationDraft({ ...leftBlank, firstName: "Sam" }).name).toBe("Mr. Sam");
    // A title on its own is not a name.
    expect(brokerRegistrationDraft(leftBlank).name).toBe("");
  });

  it("lists only what was filled in, in the form's order", () => {
    const draft = brokerRegistrationDraft({
      ...leftBlank,
      company: "Acme",
      website: "https://acme.example",
      phone: "050 123 4567",
      terms: true,
      authority: true,
      files: [{ label: "Trade License / Commercial License", value: "attachment:brokers/2026/12/x/1.pdf" }],
    });
    expect(draft.phone).toBe("+971 50 123 4567");
    expect(draft.details).toEqual([
      { label: "Company / agency", value: "Acme" },
      { label: "Website", value: "https://acme.example" },
      { label: "Trade License / Commercial License", value: "attachment:brokers/2026/12/x/1.pdf" },
      { label: "Country", value: "United Arab Emirates (+971)" },
      { label: "Terms accepted", value: "Yes" },
      { label: "Authorised to share the documents", value: "Yes" },
    ]);
    // With no phone number, the country chosen beside it says nothing.
    expect(brokerRegistrationDraft({ ...leftBlank, company: "Acme" }).details).toEqual([{ label: "Company / agency", value: "Acme" }]);
    // Nothing ticked: no line says so.
    expect(brokerRegistrationDraft(leftBlank).details).toEqual([]);
  });

  it("is not sent when nothing was filled in; the two checkboxes alone are not a registration", () => {
    expect(registrationSaysNothing(brokerRegistrationDraft(leftBlank))).toBe(true);
    expect(registrationSaysNothing(brokerRegistrationDraft({ ...leftBlank, terms: true, authority: true }))).toBe(true);
    expect(registrationSaysNothing(brokerRegistrationDraft({ ...leftBlank, files: [{ label: "Trade License", value: "trade.pdf" }] }))).toBe(false);
    expect(registrationSaysNothing(brokerRegistrationDraft({ ...leftBlank, message: "Hello" }))).toBe(false);
    expect(registrationSaysNothing(brokerRegistrationDraft({ ...leftBlank, phone: "050 123 4567" }))).toBe(false);
  });
});

describe("what /api/contact refuses", () => {
  const form = { registration: false, name: "Sam", email: "sam@example.com", phone: null, message: "Hello", details: [] };

  it("is what it was for every other form: a name, an email and a message", () => {
    expect(contactRefusal(form)).toBeNull();
    expect(contactRefusal({ ...form, name: "" })).toBe("required");
    expect(contactRefusal({ ...form, email: "" })).toBe("required");
    expect(contactRefusal({ ...form, message: "" })).toBe("required");
    expect(contactRefusal({ ...form, email: "not-an-email" })).toBe("email");
  });

  it("asks nothing of a broker registration but that it says something", () => {
    const registration = { ...form, registration: true, name: "", email: "", message: "" };
    expect(contactRefusal(registration)).toBe("registrationEmpty");
    expect(contactRefusal({ ...registration, email: "broker@example.com" })).toBeNull();
    expect(contactRefusal({ ...registration, phone: "+971 50 123 4567" })).toBeNull();
    expect(contactRefusal({ ...registration, message: "Hello" })).toBeNull();
    expect(contactRefusal({ ...registration, details: [{ label: "Trade License", value: "attachment:brokers/2026/12/x/1.pdf" }] })).toBeNull();
    // The two checkboxes alone are not a registration.
    expect(contactRefusal({ ...registration, details: [{ label: "Terms accepted", value: "Yes" }, { label: "Authorised to share the documents", value: "Yes" }] })).toBe("registrationEmpty");
    // An email that was typed must still be one.
    expect(contactRefusal({ ...registration, email: "not-an-email" })).toBe("email");
  });

  it("says so in the visitor's language", () => {
    expect(contactError("en", "registrationEmpty")).toBe("Please fill in at least one field.");
    for (const locale of ["ar", "ja"] as const) {
      expect(contactError(locale, "registrationEmpty")).not.toBe(contactError("en", "registrationEmpty"));
    }
  });
});
