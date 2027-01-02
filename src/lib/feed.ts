export const POST_KINDS = ["sell", "buy", "deal", "news", "done"] as const;
export type PostKind = (typeof POST_KINDS)[number];

/** Photos on a post (the database allows 10; the feed card has room for 4). */
export const MAX_POST_IMAGES = 4;
/** Post kinds that may carry photos. "done" posts are written by the system from a finished deal. */
export const PHOTO_POST_KINDS: readonly PostKind[] = ["news", "sell", "deal", "buy"];
export const kindAllowsPhotos = (kind: PostKind) => PHOTO_POST_KINDS.includes(kind);

export const isPostKind = (v: unknown): v is PostKind => POST_KINDS.includes(v as PostKind);

/** How long a "deal" (special offer) post stays open, chosen by the author. */
export const DEAL_DURATIONS = { h24: 24, h48: 48, d7: 24 * 7 } as const;
export type DealDuration = keyof typeof DEAL_DURATIONS;

const HOUR = 3_600_000;
/** One relevance point is worth this much recency: a matching post can outrank newer, unrelated ones. */
const HOURS_PER_POINT = 36;

type Rankable = {
  created_at: string;
  company_id: string;
  company: { country_code: string; company_categories: { category_id: string }[] } | null;
};

/**
 * Feed order is relevance first, not popularity (see docs/concept.md).
 * Score = shared industries x 2 + same country (your own posts get no boost). Each point moves a post HOURS_PER_POINT hours newer.
 */
export function rankPosts<T extends Rankable>(
  posts: T[],
  me: { companyId: string; categoryIds: string[]; country: string },
): T[] {
  const mine = new Set(me.categoryIds);
  const key = (p: T) => {
    if (p.company_id === me.companyId) return new Date(p.created_at).getTime(); // your own posts are not "relevant" to you
    const shared = (p.company?.company_categories ?? []).filter((c) => mine.has(c.category_id)).length;
    const score = shared * 2 + (p.company?.country_code === me.country ? 1 : 0);
    return new Date(p.created_at).getTime() + score * HOURS_PER_POINT * HOUR;
  };
  return [...posts].sort((a, b) => key(b) - key(a));
}

/** The request behind a "buy" post, as shown in the feed. `null` once it is no longer visible to the reader. */
export type FeedRfq = {
  id: string;
  title: string;
  kind: "product" | "service";
  quantity: number | null;
  unit: string | null;
  target_unit_price_minor: number | null;
  currency: string;
  needed_by: string | null;
  ship_to_country: string | null;
  status: "open" | "closed" | "awarded" | "cancelled" | "expired";
  expires_at: string | null;
};

export const FEED_RFQ_SELECT =
  "rfq:rfqs!rfq_id(id, title, kind, quantity, unit, target_unit_price_minor, currency, needed_by, ship_to_country, status, expires_at)";

/** The product or service behind a "sell" post, as shown in the feed. `null` once it is no longer public. */
export type FeedProduct = {
  id: string;
  kind: "product" | "service";
  title: string;
  image_paths: string[];
  currency: string;
  price_tiers: { min_qty: number; unit_price_minor: number }[];
  min_order_qty: number;
  price_note: string | null;
  status: "draft" | "published" | "archived";
};

export const FEED_PRODUCT_SELECT =
  "product:products!product_id(id, kind, title, image_paths, currency, price_tiers, min_order_qty, price_note, status)";
