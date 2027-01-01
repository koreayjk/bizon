import { getTranslations } from "next-intl/server";
import { InstallHint } from "@/components/install-hint";
import { PostCard, type FeedComment, type FeedPost } from "@/components/post-card";
import { buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { FEED_PRODUCT_SELECT, FEED_RFQ_SELECT, isPostKind, POST_KINDS, rankPosts } from "@/lib/feed";
import { currentTime } from "@/lib/time";

const FEED_SIZE = 60;

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const t = await getTranslations("feed");
  const { kind: kindParam } = await searchParams;
  const kind = isPostKind(kindParam) ? kindParam : null;
  const { supabase, company } = await getAppContext();
  const now = currentTime();

  let query = supabase
    .from("posts")
    .select(
      `id, kind, body, created_at, expires_at, company_id, ${FEED_RFQ_SELECT}, ${FEED_PRODUCT_SELECT}, company:companies(id, name, country_code, size_tier, verification_level, company_categories(category_id))`,
    )
    .order("created_at", { ascending: false })
    .limit(FEED_SIZE);
  if (kind) query = query.eq("kind", kind);

  const [{ data: postRows }, { data: myCategories }] = await Promise.all([
    query,
    supabase.from("company_categories").select("category_id").eq("company_id", company.id),
  ]);

  const posts = rankPosts((postRows ?? []) as unknown as FeedPost[], {
    companyId: company.id,
    categoryIds: (myCategories ?? []).map((c) => c.category_id as string),
    country: company.country_code,
  });
  const ids = posts.map((p) => p.id);

  // RLS returns my own interests plus everyone's interests on MY posts, nothing else.
  const [{ data: interestRows }, { data: saveRows }, { data: commentRows }] = ids.length
    ? await Promise.all([
        supabase.from("post_interests").select("post_id, company_id, company:companies(name)").in("post_id", ids),
        supabase.from("post_saves").select("post_id").in("post_id", ids),
        supabase
          .from("post_comments")
          .select("id, post_id, parent_id, body, company_id, company:companies(name)")
          .in("post_id", ids)
          .order("created_at"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const interests = (interestRows ?? []) as unknown as { post_id: string; company_id: string; company: { name: string } | null }[];
  const savedIds = new Set((saveRows ?? []).map((r) => r.post_id as string));
  const comments = (commentRows ?? []) as unknown as FeedComment[];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
        <Link href="/post/new" className={buttonClass("primary")}>
          {t("newPost")}
        </Link>
      </div>

      <InstallHint />

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t("title")}>
        {[null, ...POST_KINDS].map((k) => {
          const active = k === kind;
          return (
            <Link
              key={k ?? "all"}
              href={k ? `/home?kind=${k}` : "/home"}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm transition-colors ${
                active ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink hover:bg-brand-50"
              }`}
            >
              {k ? t(`kinds.${k}`) : t("filterAll")}
            </Link>
          );
        })}
      </nav>

      {posts.length === 0 ? (
        <Card className="text-center text-muted">{kind ? t("emptyFiltered") : t("empty")}</Card>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              myCompanyId={company.id}
              now={now}
              interested={interests.some((i) => i.post_id === post.id && i.company_id === company.id)}
              saved={savedIds.has(post.id)}
              interestedBy={
                post.company_id === company.id
                  ? interests.filter((i) => i.post_id === post.id).map((i) => i.company?.name ?? "")
                  : []
              }
              comments={comments.filter((c) => c.post_id === post.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
