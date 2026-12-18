import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { articleContact, newsCaption, newsListingDefaults, readingMinutes } from "./news-listing";

// The button at the end of every article ("Contact KPD") is edited under
// Pages → News since 18 Dec 2026: until then it was a fixed word of the site.
describe("the button at the end of an article", () => {
  it("is “Contact KPD” opening the Contact page until an editor changes it", () => {
    expect(newsListingDefaults.articleContactLabel).toBe("Contact KPD");
    expect(articleContact({}, "en")).toEqual({ label: "Contact KPD", href: "/contact" });
    expect(articleContact({ articleContactLabel: "  ", articleContactUrl: "" }, "en")).toEqual({ label: "Contact KPD", href: "/contact" });
  });

  it("shows what the editor saved; a link inside the site keeps the page's language", () => {
    expect(articleContact({ articleContactLabel: "Talk to the team", articleContactUrl: "/about" }, "en")).toEqual({ label: "Talk to the team", href: "/about" });
    expect(articleContact({ articleContactLabel: "Talk to the team", articleContactUrl: "/about" }, "ja")).toEqual({ label: "Talk to the team", href: "/ja/about" });
    expect(articleContact({ articleContactUrl: "https://example.com/brochure" }, "ar").href).toBe("https://example.com/brochure");
  });

  it("reads in the page's language where the page still shows the built-in wording", () => {
    expect(articleContact({}, "ja").label).toBe(t("ja", "article.contact"));
    expect(articleContact({}, "ja").label).not.toBe("Contact KPD");
    expect(articleContact({}, "ar").label).toBe(t("ar", "article.contact"));
  });

  it("opens nothing that is not a page of the site or another site", () => {
    for (const url of ["javascript:alert(1)", "contact", "//evil.example/x", "data:text/html,x"]) {
      expect(articleContact({ articleContactUrl: url }, "en").href, url).toBe("/contact");
    }
  });

  it("and the article page asks for it that way", () => {
    const source = readFileSync(join(process.cwd(), "src/components/public/article-view.tsx"), "utf8");
    expect(source).toMatch(/href=\{contactButton\.href\}>\{contactButton\.label\}/);
    // The fixed word written in the page again would ignore what the editor saved.
    expect(source).not.toMatch(/>\{t\(locale, "article\.contact"\)\}</);
  });
});

describe("readingMinutes", () => {
  it("counts words across paragraphs, minimum one minute", () => {
    expect(readingMinutes(["one two three"])).toBe(1);
    expect(readingMinutes([Array(660).fill("word").join(" ")])).toBe(3);
    expect(readingMinutes(null)).toBe(1);
  });
});

describe("newsCaption", () => {
  const news = { kind: "NEWS", minutes: 1, publishedAt: "2026-06-10T00:00:00.000Z" } as const;
  const journal = { kind: "BLOG", minutes: 2, publishedAt: null } as const;

  it("labels journal pieces and news", () => {
    expect(newsCaption({ kind: "BLOG", minutes: 2, publishedAt: null })).toBe("Perspective · 2 min read");
    expect(newsCaption({ kind: "NEWS", minutes: 1, publishedAt: "2026-06-10T00:00:00.000Z" })).toBe("Announcement · Jun 2026");
    expect(newsCaption({ kind: "NEWS", minutes: 1, publishedAt: null })).toBe("Announcement");
    // Named or not, an English page has the caption it always had.
    expect(newsCaption(news, "en", { announcement: "Announcements" })).toBe("Announcement · Jun 2026");
    expect(newsCaption(journal, "en", { perspective: "Perspectives" })).toBe("Perspective · 2 min read");
  });

  it("in another language names the kind as the page's filter does, and writes the month and the reading time in it", () => {
    expect(newsCaption(news, "ja", { announcement: "お知らせ" })).toBe("お知らせ · 2026年6月");
    expect(newsCaption(journal, "ja", { perspective: "視点" })).toBe("視点 · 2分");
    // With no name saved, the kind is the page's own word for news.
    expect(newsCaption({ ...news, publishedAt: null }, "ja", {})).toBe("ニュース");
    const arabic = newsCaption(news, "ar", { announcement: "الإعلانات" });
    expect(arabic).toMatch(/^الإعلانات · .* 2026$/);
    expect(arabic).not.toMatch(/[A-Za-z]/);
  });
});
