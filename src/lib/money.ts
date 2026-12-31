/** Currencies offered in the listing form. Amounts are stored as integers in the currency's minor unit. */
export const CURRENCIES = ["USD", "EUR", "GBP", "KRW", "JPY", "CNY", "AUD", "CAD", "SGD", "THB", "VND", "INR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const isCurrency = (v: unknown): v is Currency => CURRENCIES.includes(v as Currency);

/** 2 for USD, 0 for KRW/JPY/VND, taken from the platform's Intl data. */
export function minorDigits(currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** "12.50" + "USD" -> 1250. Returns null for anything that is not a plain non-negative amount. */
export function toMinor(input: string, currency: string): number | null {
  const text = input.trim().replace(/,/g, "");
  const m = /^(\d{1,12})(?:\.(\d+))?$/.exec(text);
  if (!m) return null;
  const digits = minorDigits(currency);
  const fraction = m[2] ?? "";
  if (fraction.length > digits) return null;
  return Number(m[1]) * 10 ** digits + Number(fraction.padEnd(digits, "0") || "0");
}

export const fromMinor = (minor: number, currency: string) => minor / 10 ** minorDigits(currency);

export function formatMoney(minor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(fromMinor(minor, currency));
}

/** Plain decimal text for an input field: 1250 + "USD" -> "12.50". */
export function toInputAmount(minor: number, currency: string) {
  return fromMinor(minor, currency).toFixed(minorDigits(currency));
}
