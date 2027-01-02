import { z } from "zod";
import { isCurrency, toMinor } from "@/lib/money";

export type QuoteStatus = "submitted" | "accepted" | "rejected" | "withdrawn";

export const QUOTE_SELECT =
  "id, rfq_id, seller_company_id, unit_price_minor, currency, min_qty, lead_time_days, terms, status, created_at, " +
  "seller:companies!seller_company_id(id, name, country_code, size_tier, verification_level), " +
  "rfq:rfqs!rfq_id(id, title, kind, status, currency, quantity, unit)";

export type Quote = {
  id: string;
  rfq_id: string;
  seller_company_id: string;
  unit_price_minor: number;
  currency: string;
  min_qty: number | null;
  lead_time_days: number | null;
  terms: string | null;
  status: QuoteStatus;
  created_at: string;
  seller: {
    id: string;
    name: string;
    country_code: string;
    size_tier: "scout" | "ranger" | "captain" | "titan";
    verification_level: "unverified" | "business_verified" | "advanced_verified";
  } | null;
  rfq: { id: string; title: string; kind: "product" | "service"; status: string; currency: string; quantity: number | null; unit: string | null } | null;
};

const intText = (max: number, key: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().regex(/^\d{1,9}$/, key).nullable())
    .refine((v) => v === null || Number(v) <= max, key);

/** Validation for the quote form. Messages are `errors.*` translation keys. */
export const quoteSchema = z.object({
  rfqId: z.string().uuid("not_found"),
  price: z.string().trim().min(1, "invalid_price"),
  currency: z.string().refine(isCurrency, "invalid_currency"),
  minQty: intText(1_000_000_000, "invalid_min_qty"),
  leadTime: intText(730, "invalid_lead_time"),
  terms: z.string().trim().max(3000).transform((v) => (v === "" ? null : v)).nullable(),
});

export const priceToMinor = (text: string, currency: string) => toMinor(text, currency);

export type Deal = {
  id: string;
  status: "active" | "completed" | "cancelled";
  accepted_at: string;
  rfq_id: string;
  buyer_company_id: string;
  seller_company_id: string;
  rfq: { id: string; title: string; kind: "product" | "service"; quantity: number | null; unit: string | null; currency: string } | null;
  quote: { unit_price_minor: number; currency: string; min_qty: number | null; lead_time_days: number | null; terms: string | null } | null;
  buyer: Quote["seller"];
  seller: Quote["seller"];
};

export const DEAL_SELECT =
  "id, status, accepted_at, rfq_id, buyer_company_id, seller_company_id, " +
  "rfq:rfqs!rfq_id(id, title, kind, quantity, unit, currency), " +
  "quote:quotes!quote_id(unit_price_minor, currency, min_qty, lead_time_days, terms), " +
  "buyer:companies!deals_buyer_company_id_fkey(id, name, country_code, size_tier, verification_level), " +
  "seller:companies!deals_seller_company_id_fkey(id, name, country_code, size_tier, verification_level)";
