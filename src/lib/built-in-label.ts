import { t, type MessageKey } from "@/lib/i18n";
import { DEFAULT_LOCALE, type Locale } from "@/lib/locales";

/// A label the page shows from the site's built-in wording where the editor
/// saved none. That wording is the site's own word, so in another language it
/// reads from the dictionary: `key` is the string whose English is that
/// wording. What the editor saved is shown as it is — a translation saved on a
/// language's tab comes first, as everywhere — and an English page shows
/// exactly what it shows today.
///
///   builtInLabel(locale, shown, defaults.call, "contactLabels.call")
export function builtInLabel(locale: Locale, shown: string, approved: string, key: MessageKey): string {
  if (locale === DEFAULT_LOCALE || shown !== approved) return shown;
  return t(locale, key);
}
