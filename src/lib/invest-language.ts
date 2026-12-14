import type { MessageKey } from "@/lib/i18n";
import type { Locale } from "@/lib/locales";
import { builtInLabel } from "./built-in-label";
import { investLabel, investLabelDefaults, type InvestLabels } from "./invest-defaults";

/// The dictionary's word for the approved wording of each label of the
/// Investor page (investLabelDefaults). Until 12 Dec 2026 the page showed
/// those labels in English on its Arabic and Japanese pages: they are not
/// strings read with t() but the built-in wording of CMS fields, and the
/// client's sheet has no row for them. Where the dictionary already had the
/// word — from the page's delivered layout — that string is used, so a
/// reviewer's correction is made in one place.
export const investLabelKeys: Record<keyof typeof investLabelDefaults, MessageKey> = {
  benefits: "invest.capBenefits",
  market: "invest.capMarket",
  calculator: "invest.capCalculator",
  payment: "invest.capPayment",
  pathway: "invest.capPathway",
  liquidity: "invest.capLiquidity",
  featured: "invest.capFeatured",
  calculatorButton: "investLabels.calculatorButton",
  subnavCta: "dev.enquireEyebrow",
  yieldCity: "investLabels.yieldCity",
  yieldGross: "investLabels.yieldGross",
  yieldGain: "investLabels.yieldGain",
  featuredCta: "home.cardCta",
};

/// An Investor page label in the page's language: what the editor saved on
/// that language's tab, else the dictionary's word for the approved wording.
/// An English page, and a wording of the editor's own, are given back as they came.
export function investLabelIn(locale: Locale, labels: Partial<InvestLabels> | undefined, key: keyof typeof investLabelDefaults): string {
  return builtInLabel(locale, investLabel(labels, key), investLabelDefaults[key], investLabelKeys[key]);
}
