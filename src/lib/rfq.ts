import { z } from "zod";
import { isCurrency, toMinor } from "@/lib/money";

export const RFQ_VALID_DAYS = [7, 14, 30] as const;
export const RFQ_TABS = ["sent", "open", "quoted", "deals"] as const;
export type RfqTab = (typeof RFQ_TABS)[number];
export type RfqStatus = "open" | "closed" | "awarded" | "cancelled" | "expired";

export const RFQ_SELECT =
  "id, kind, title, description, quantity, unit, target_unit_price_minor, currency, needed_by, ship_to_country, ship_to_city, " +
  "status, expires_at, created_at, buyer_company_id, product_id, " +
  "category:categories!category_id(id, name_en, name_ko), " +
  "buyer:companies!buyer_company_id(id, name, country_code, size_tier, verification_level), " +
  "product:products!product_id(id, title)";

export type Rfq = {
  id: string;
  kind: "product" | "service";
  title: string;
  description: string | null;
  quantity: number | null;
  unit: string | null;
  target_unit_price_minor: number | null;
  currency: string;
  needed_by: string | null;
  ship_to_country: string | null;
  ship_to_city: string | null;
  status: RfqStatus;
  expires_at: string | null;
  created_at: string;
  buyer_company_id: string;
  product_id: string | null;
  category: { id: string; name_en: string; name_ko: string } | null;
  buyer: {
    id: string;
    name: string;
    country_code: string;
    size_tier: "scout" | "ranger" | "captain" | "titan";
    verification_level: "unverified" | "business_verified" | "advanced_verified";
  } | null;
  product: { id: string; title: string } | null;
};

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === "" ? null : v)).nullable();

/** Validation for the request form. Messages are `errors.*` translation keys. */
export const rfqSchema = z.object({
  kind: z.enum(["product", "service"], "invalid_listing_kind"),
  title: z.string().trim().min(2, "invalid_title").max(160, "invalid_title"),
  description: optionalText(5000),
  categoryId: z.string().uuid("category_required"),
  productId: z.string().uuid().nullable(),
  quantity: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().regex(/^\d{1,9}$/, "invalid_quantity").nullable()),
  unit: optionalText(30),
  currency: z.string().refine(isCurrency, "invalid_currency"),
  targetPrice: z.string().trim(),
  neededBy: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_date").nullable()),
  country: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().regex(/^[A-Z]{2}$/, "invalid_country").nullable()),
  city: optionalText(120),
  validDays: z.coerce.number().refine((n) => (RFQ_VALID_DAYS as readonly number[]).includes(n), "generic"),
});

/** Target unit price text -> minor units; empty means none, a bad value is an error. */
export function parseTarget(text: string, currency: string): number | null | "invalid_price" {
  if (text.trim() === "") return null;
  const v = toMinor(text, currency);
  return v === null ? "invalid_price" : v;
}
