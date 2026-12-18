// ── News listing (Gallery light) ─────────────────────────────────────────────
// Server-side data for /news: published CMS articles, newest first. This
// replaces the delivered live-news.js render, which already showed only these
// CMS articles whenever any were published (it fell back to the RSS feed only
// when the CMS returned nothing).

import { db } from "@/lib/db";
import { builtInLabel } from "@/lib/built-in-label";
import { isAddress } from "@/lib/cta-link";
import type { TextStyle } from "@/lib/text-style";
import { DEFAULT_LOCALE, dateLocale, localeHref, type Locale } from "@/lib/locales";
import { t, type MessageKey } from "@/lib/i18n";

export type NewsListItem = {
  slug: string;
  kind: "NEWS" | "BLOG";
  title: string;
  summary: string;
  coverImage: string;
  coverImageAlt: string;
  publishedAt: string | null;
  minutes: number;
};

/// Editable copy for /news (Pages → News). A blank field keeps the approved
/// 2.1 wording; pressVisible false hides the press band.
export type NewsListingCopy = {
  eyebrow?: string; heading?: string; intro?: string;
  featureCta?: string; cardCta?: string; emptyText?: string;
  pressVisible?: boolean; pressLabel?: string; pressHeading?: string; pressText?: string;
  pressLinkLabel?: string; pressLinkText?: string; pressLinkUrl?: string;
  /// "In the press" (outside coverage, see press-coverage.ts). coverage
  /// undefined = the supplied launch coverage; coverageVisible false hides it.
  coverageVisible?: boolean; coverageLabel?: string; coverageHeading?: string;
  coverage?: unknown;
  /// "press" leads the page with the press coverage as image cards instead of
  /// CMS articles (client: no internal news for now). Absent = articles.
  layout?: "articles" | "press";
  filterAll?: string; filterPerspective?: string; filterAnnouncement?: string;
  pressCardCta?: string;
  headingStyle?: TextStyle; pressHeadingStyle?: TextStyle; pressTextStyle?: TextStyle;
  /// The button beside "Back to news" at the end of every article (client
  /// feedback, 18 Dec 2026): its text and where it leads. Blank keeps "Contact
  /// KPD" and the Contact page.
  articleContactLabel?: string;
  articleContactUrl?: string;
};

export const newsListingDefaults = {
  eyebrow: "Media",
  heading: "News\n**and updates.**",
  featureCta: "Read the article",
  cardCta: "Read",
  emptyText: "New articles will appear here soon.",
  pressLabel: "Press",
  pressHeading: "Media enquiries.",
  pressText: "For interviews, imagery and statements, contact the KPD media team.",
  pressLinkLabel: "Press form",
  pressLinkText: "Send a media request",
  pressLinkUrl: "/contact",
  filterAll: "All",
  filterPerspective: "Perspectives",
  filterAnnouncement: "Announcements",
  pressCardCta: "Read the article",
  articleContactLabel: "Contact KPD",
  articleContactUrl: "/contact",
} as const;

/// The button at the end of an article, as a visitor gets it. The wording an
/// editor saved is shown as it is (a translation saved on a language's tab
/// comes first, as everywhere); where the page still shows the built-in "Contact
/// KPD" it reads in the page's language, like the site's other own words.
export function articleContact(copy: NewsListingCopy, locale: Locale): { label: string; href: string } {
  const savedLabel = copy.articleContactLabel?.trim() ?? "";
  const label = builtInLabel(locale, savedLabel || newsListingDefaults.articleContactLabel, newsListingDefaults.articleContactLabel, "article.contact");
  // Only a page of the site or another site: anything else keeps the Contact page.
  const savedUrl = copy.articleContactUrl?.trim() ?? "";
  const href = isAddress(savedUrl) ? localeHref(savedUrl, locale) : localeHref(newsListingDefaults.articleContactUrl, locale);
  return { label, href };
}

/// Reading time from the article body (string[] of paragraphs), at least 1 minute.
export function readingMinutes(body: unknown): number {
  const text = Array.isArray(body) ? body.filter((part): part is string => typeof part === "string").join(" ") : typeof body === "string" ? body : "";
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return Math.max(1, Math.round(words / 220));
}

/// "Perspective · 2 min read" for journal pieces, "Announcement · Jun 2026" for
/// news. In another language the kind is the name the editor gave the category
/// on this page (the filter tab's label), the reading time the client's own
/// "{n} min", and the month and year are written in that language.
export function newsCaption(item: Pick<NewsListItem, "kind" | "minutes" | "publishedAt">, locale: Locale = "en", labels: { perspective?: string; announcement?: string } = {}): string {
  const date = item.publishedAt ? new Date(item.publishedAt) : null;
  const monthYear = (region: string) => (date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(region, { month: "short", year: "numeric", timeZone: "UTC" }).format(date) : "");
  if (locale === DEFAULT_LOCALE) {
    if (item.kind === "BLOG") return `Perspective · ${item.minutes} min read`;
    const when = monthYear("en-GB");
    return when ? `Announcement · ${when}` : "Announcement";
  }
  const named = (label: string | undefined, fallback: MessageKey) => label?.trim() || t(locale, fallback);
  if (item.kind === "BLOG") return `${named(labels.perspective, "article.blog")} · ${t(locale, "dev.minutes", { number: item.minutes })}`;
  const kind = named(labels.announcement, "nav.news");
  const when = monthYear(dateLocale(locale));
  return when ? `${kind} · ${when}` : kind;
}

/// Never throws: when the database is unreachable the page renders with no articles.
export async function loadNewsArticles(limit = 60): Promise<NewsListItem[]> {
  try {
    const rows = await db.article.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: limit,
      select: { slug: true, kind: true, title: true, summary: true, coverImage: true, coverImageAlt: true, publishedAt: true, body: true },
    });
    return rows.map((row) => ({
      slug: row.slug,
      kind: row.kind === "BLOG" ? "BLOG" : "NEWS",
      title: row.title,
      summary: row.summary,
      coverImage: row.coverImage ?? "",
      coverImageAlt: row.coverImageAlt ?? "",
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      minutes: readingMinutes(row.body),
    }));
  } catch {
    return [];
  }
}

export async function loadNewsListingCopy(): Promise<NewsListingCopy> {
  const listing = await db.siteSetting.findUnique({ where: { key: "news_listing" } }).catch(() => null);
  return (listing?.value && typeof listing.value === "object" && !Array.isArray(listing.value) ? listing.value : {}) as NewsListingCopy;
}
