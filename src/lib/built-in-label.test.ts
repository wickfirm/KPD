import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { builtInLabel } from "@/lib/built-in-label";
import en from "@/lib/i18n/en";
import { contactInquiryDefaults } from "@/lib/contact-inquiry-content";
import { investLabelDefaults } from "@/lib/invest-defaults";
import { investLabelIn, investLabelKeys } from "@/lib/invest-language";

// A label the page shows from the site's built-in wording where the editor
// saved none. Until 12 Dec 2026 the Investor page's section labels ("Why
// Dubai", "Rental yield", "Open the calculator", "Enquire") and the Contact
// page's "Call" and "Email" read in English on the Arabic and Japanese pages:
// they are the built-in wording of CMS fields, which no translation covered
// and the client's sheet has no row for.

const englishOf = (key: string) => {
  const [area, name] = key.split(".") as [keyof typeof en, string];
  return (en[area] as Record<string, string>)[name];
};

describe("a built-in label", () => {
  it("is given back as it came on an English page", () => {
    expect(builtInLabel("en", "Why Dubai", "Why Dubai", "invest.capBenefits")).toBe("Why Dubai");
    expect(builtInLabel("en", "An editor's wording", "Why Dubai", "invest.capBenefits")).toBe("An editor's wording");
  });

  it("reads in the page's language where the page shows the built-in wording", () => {
    expect(builtInLabel("ja", "Why Dubai", "Why Dubai", "invest.capBenefits")).toBe("なぜドバイなのか");
    expect(builtInLabel("ar", "Call", "Call", "contactLabels.call")).toBe("اتصال");
  });

  it("is left as it is when it is a wording of the editor's own — or a translation saved on a language's tab", () => {
    expect(builtInLabel("ja", "ドバイの魅力", "Why Dubai", "invest.capBenefits")).toBe("ドバイの魅力");
    expect(builtInLabel("ja", "The editor's own caption", "Why Dubai", "invest.capBenefits")).toBe("The editor's own caption");
  });
});

describe("the Investor page's labels", () => {
  const all = Object.keys(investLabelDefaults) as (keyof typeof investLabelDefaults)[];

  it("every built-in label has a string of the dictionary, and that string's English is the label's wording", () => {
    expect(Object.keys(investLabelKeys).sort()).toEqual([...all].sort());
    for (const key of all) expect(englishOf(investLabelKeys[key]), key).toBe(investLabelDefaults[key]);
  });

  it("read in the page's language where nothing is saved; what is saved, in any language, is shown as it is", () => {
    expect(investLabelIn("en", undefined, "calculatorButton")).toBe("Open the calculator");
    expect(investLabelIn("ja", undefined, "calculatorButton")).toBe("計算ツールを開く");
    expect(investLabelIn("ja", undefined, "subnavCta")).toBe("お問い合わせ");
    expect(investLabelIn("ja", { yieldGross: "", market: "  " }, "yieldGross")).toBe("表面賃料利回り");
    expect(investLabelIn("ja", { market: "編集者の見出し" }, "market")).toBe("編集者の見出し");
    expect(investLabelIn("ar", undefined, "yieldCity")).toBe("المدينة / السوق");
  });

  it("and the page asks for each of them that way", () => {
    const source = readFileSync(join(process.cwd(), "src/components/public/invest-view.tsx"), "utf8");
    // A label read any other way would be English on every other language's page again.
    expect(source).not.toMatch(/\binvestLabel\(/);
    for (const key of all) expect(source, key).toMatch(new RegExp(`investLabelIn\\(locale, c\\.labels, "${key}"\\)`));
  });
});

describe("the Contact page's lines above the phone number and the e-mail address", () => {
  it("read in the page's language where nothing is saved", () => {
    expect(builtInLabel("ja", contactInquiryDefaults.quickCallLabel, "Call", "contactLabels.call")).toBe("お電話");
    expect(builtInLabel("ja", contactInquiryDefaults.quickEmailLabel, "Email", "news.email")).toBe("メール");
    expect(builtInLabel("en", contactInquiryDefaults.quickEmailLabel, "Email", "news.email")).toBe("Email");
    expect(englishOf("news.email")).toBe(contactInquiryDefaults.quickEmailLabel);
  });

  it("and the page asks for both that way", () => {
    const source = readFileSync(join(process.cwd(), "src/components/public/page-views.tsx"), "utf8");
    expect(source).toMatch(/\{builtInLabel\(locale, inquiryCopy\.quickCallLabel, contactInquiryDefaults\.quickCallLabel, "contactLabels\.call"\)\}/);
    expect(source).toMatch(/\{builtInLabel\(locale, inquiryCopy\.quickEmailLabel, contactInquiryDefaults\.quickEmailLabel, "news\.email"\)\}/);
    expect(source).not.toMatch(/\{inquiryCopy\.quick(Call|Email)Label\}/);
  });
});
