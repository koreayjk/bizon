export const POST_KINDS = ["sell", "buy", "deal", "news", "done"] as const;
export type PostKind = (typeof POST_KINDS)[number];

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
