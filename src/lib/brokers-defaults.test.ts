import { describe, expect, it } from "vitest";
import { brokerDocuments, brokerRegistrationDefaults, brokersIntroDefault, mergeBrokerRegistrationContent } from "./brokers-defaults";
import { mergeLocale, translationDiff } from "./translations/merge-locale";

describe("the Brokers page's content", () => {
  it("lists the ten company documents the client asked for, in his order and wording", () => {
    expect(brokerRegistrationDefaults.documents).toEqual([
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
    ]);
  });

  it("asks for every document, except one marked as needed only in some cases", () => {
    const documents = brokerDocuments(brokerRegistrationDefaults);
    expect(documents.filter((document) => !document.optional).map((document) => document.name)).toHaveLength(9);
    expect(documents.filter((document) => document.optional)).toEqual([{ name: "Power of Attorney (if applicable)", optional: true }]);
    expect(brokerDocuments({ ...brokerRegistrationDefaults, documents: ["Trade License", "Passport (Optional)", "Visa (optional )", "MOA (if required)"] }).map((document) => document.optional)).toEqual([false, true, true, false]);
  });

  it("keeps a usable page from nothing saved, a half-saved block or an older version", () => {
    expect(mergeBrokerRegistrationContent(undefined)).toEqual(brokerRegistrationDefaults);
    expect(mergeBrokerRegistrationContent("x")).toEqual(brokerRegistrationDefaults);
    const saved = { type: "broker-registration", formHeading: "  Register with us  ", documents: [" A ", "", 7, "B"], kicker: "old key" };
    const merged = mergeBrokerRegistrationContent(saved);
    expect(merged.formHeading).toBe("Register with us");
    expect(merged.documents).toEqual(["A", "B"]);
    expect(merged.submitLabel).toBe(brokerRegistrationDefaults.submitLabel);
    // A list emptied by hand is the standard list again: the form must have something to upload.
    expect(mergeBrokerRegistrationContent({ ...saved, documents: [] }).documents).toEqual(brokerRegistrationDefaults.documents);
  });

  it("has an introduction for the page until an editor writes one", () => {
    expect(brokersIntroDefault).not.toMatch(/\s{2,}/);
    expect(brokersIntroDefault.endsWith(".")).toBe(true);
  });

  it("translates its wording and its documents, and nothing else", () => {
    const english = { ...brokerRegistrationDefaults };
    // A list is translated by position, and only when it has an entry for every line.
    const arabic = { documentsHeading: "المستندات المطلوبة", documents: english.documents.map((name, index) => (index === 0 ? "رخصة تجارية" : index === 2 ? "بطاقة وسيط" : null)) };
    const translation = translationDiff(english, mergeLocale(english, arabic));
    const shown = mergeLocale(english, translation);
    expect(shown.documentsHeading).toBe("المستندات المطلوبة");
    expect(shown.documents.slice(0, 3)).toEqual(["رخصة تجارية", "RERA Registration Certificate", "بطاقة وسيط"]);
    expect(shown.formHeading).toBe(english.formHeading);
    // A translation never adds an eleventh document, and never reaches a key that is not text.
    expect(mergeLocale(english, { documents: [...english.documents, "Extra"], submitLabel: "أرسل" }).documents).toHaveLength(10);
    expect(mergeLocale(english, { type: "something-else" })).toEqual(english);
  });
});
