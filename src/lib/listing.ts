import { z } from "zod";
import { isCurrency, toMinor } from "@/lib/money";

export const LISTING_KINDS = ["product", "service"] as const;
export type ListingKind = (typeof LISTING_KINDS)[number];
export const isListingKind = (v: unknown): v is ListingKind => LISTING_KINDS.includes(v as ListingKind);

export const LISTING_STATUSES = ["draft", "published", "archived"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const MAX_TIERS = 3;
export const MAX_IMAGES = 5;

export type PriceTier = { min_qty: number; unit_price_minor: number };

/** Select list shared by the market pages. */
export const LISTING_SELECT =
  "id, kind, title, description, image_paths, currency, price_tiers, min_order_qty, price_note, status, created_at, company_id, " +
  "category:categories!category_id(id, name_en, name_ko), " +
  "company:companies!company_id(id, name, country_code, size_tier, verification_level)";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable();

/** Validation for the listing form. Messages are `errors.*` translation keys. */
export const listingSchema = z.object({
  kind: z.enum(LISTING_KINDS, "invalid_listing_kind"),
  title: z.string().trim().min(2, "invalid_title").max(160, "invalid_title"),
  description: optionalText(5000),
  categoryId: z.string().uuid("category_required"),
  currency: z.string().refine(isCurrency, "invalid_currency"),
  minOrderQty: z.coerce.number().int("invalid_moq").min(1, "invalid_moq").max(1_000_000_000, "invalid_moq"),
  priceNote: optionalText(200),
  status: z.enum(["draft", "published"], "generic"),
  images: z.array(z.string().max(300)).max(MAX_IMAGES, "too_many_images"),
});

/** Turns the parallel tier fields into stored tiers. Empty rows are skipped; bad rows are an error. */
export function parseTiers(qtys: string[], prices: string[], currency: string): PriceTier[] | "invalid_price" {
  const tiers: PriceTier[] = [];
  for (let i = 0; i < Math.min(qtys.length, MAX_TIERS); i++) {
    const q = (qtys[i] ?? "").trim();
    const p = (prices[i] ?? "").trim();
    if (q === "" && p === "") continue;
    const minQty = /^\d{1,9}$/.test(q) ? Number(q) : 0;
    const price = toMinor(p, currency);
    if (minQty < 1 || price === null) return "invalid_price";
    tiers.push({ min_qty: minQty, unit_price_minor: price });
  }
  tiers.sort((a, b) => a.min_qty - b.min_qty);
  if (tiers.some((t, i) => i > 0 && t.min_qty === tiers[i - 1].min_qty)) return "invalid_price";
  return tiers;
}

/** The "from" price shown on cards: the cheapest tier. */
export const lowestPrice = (tiers: PriceTier[]) =>
  tiers.length ? Math.min(...tiers.map((t) => t.unit_price_minor)) : null;
