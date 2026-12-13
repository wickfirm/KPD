import { BrokersView } from "@/components/public/page-views";
import { JsonLd } from "@/components/public/json-ld";
import { breadcrumbJsonLd, pageMetadata, webPageJsonLd } from "@/lib/seo";
import { loadContactDetails, loadStaticBlocks } from "@/lib/static-blocks";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";
import { localizedBlocks, loadLocalizedFixedPageSeo } from "@/lib/translations/store";
import { pageLanguages } from "@/lib/hreflang";

export async function generateMetadata() {
  // The page's other languages, for hreflang: none while it has no translation.
  const [seo, locale, translated] = await Promise.all([loadLocalizedFixedPageSeo("brokers"), getLocale(), pageLanguages({ page: "brokers" })]);
  return pageMetadata(seo, locale, translated);
}
export const revalidate = 300;

/// The Brokers page in the delivered shell, in the Gallery light layout of the
/// other inner pages (src/components/public/page-views.tsx). Its introduction,
/// the list of company documents and the form's wording are CMS-managed
/// (staticPage "brokers"), with the code's own copy as fallback; the contact
/// details beside the form are siteSetting "global".
export default async function BrokersPage() {
  // The two CMS reads are independent — run them in parallel.
  const [contact, blocks] = await Promise.all([loadContactDetails(), loadStaticBlocks("brokers")]);
  // The page waits for what its metadata reads, so that its metadata can never
  // resolve after the page (Next would stream it to the end of the HTML).
  const [seo, locale] = await Promise.all([loadLocalizedFixedPageSeo("brokers"), getLocale(), pageLanguages({ page: "brokers" })]);
  return <>
    <JsonLd data={webPageJsonLd({ kind: "WebPage", name: seo.title, description: seo.description, path: seo.path }, locale)} />
    <JsonLd data={breadcrumbJsonLd([{ name: t(locale, "nav.home"), path: "/" }, { name: t(locale, "nav.brokerRegistration"), path: seo.path }], locale)} />
    <BrokersView blocks={await localizedBlocks("brokers", blocks, locale)} contact={contact} englishBlocks={locale === "en" ? undefined : blocks} />
  </>;
}
