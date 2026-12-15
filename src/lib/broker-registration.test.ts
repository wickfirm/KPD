import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { brokerRegistrationDraft, registrationSaysNothing } from "./broker-registration";
import { contactError, contactRefusal } from "./submission-language";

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
