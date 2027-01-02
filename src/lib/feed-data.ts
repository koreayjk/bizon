import type { FeedComment } from "@/components/post-card";
import type { getAppContext } from "@/lib/app-context";
import { FEED_PRODUCT_SELECT, FEED_RFQ_SELECT } from "@/lib/feed";

type Supabase = Awaited<ReturnType<typeof getAppContext>>["supabase"];

/** Everything a feed card needs from the `posts` table, with its company, request and product. */
export const FEED_POST_SELECT =
  `id, kind, body, image_paths, created_at, expires_at, company_id, ${FEED_RFQ_SELECT}, ${FEED_PRODUCT_SELECT}, ` +
  "company:companies!company_id(id, name, country_code, size_tier, verification_level, company_categories(category_id))";

export type PostInterest = { post_id: string; company_id: string; company: { name: string } | null };

/**
 * The rest of what the cards show, for the given posts: who is interested, what I saved, the public Q&A.
 * RLS returns my own interests plus everyone's interests on MY posts, nothing else.
 */
export async function loadPostExtras(supabase: Supabase, ids: string[]) {
  if (ids.length === 0) return { interests: [] as PostInterest[], savedIds: new Set<string>(), comments: [] as FeedComment[] };
  const [{ data: interestRows }, { data: saveRows }, { data: commentRows }] = await Promise.all([
    supabase.from("post_interests").select("post_id, company_id, company:companies!company_id(name)").in("post_id", ids),
    supabase.from("post_saves").select("post_id").in("post_id", ids),
    supabase
      .from("post_comments")
      .select("id, post_id, parent_id, body, company_id, company:companies!company_id(name)")
      .in("post_id", ids)
      .order("created_at"),
  ]);
  return {
    interests: (interestRows ?? []) as unknown as PostInterest[],
    savedIds: new Set((saveRows ?? []).map((r) => r.post_id as string)),
    comments: (commentRows ?? []) as unknown as FeedComment[],
  };
}

