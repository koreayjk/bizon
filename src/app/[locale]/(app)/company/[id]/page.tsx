import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CohortBadge, SizeBadge, VerificationBadge } from "@/components/badges";
import { CompanyLogo } from "@/components/company-logo";
import { ListingCard, type Listing } from "@/components/listing-card";
import { PostCard, type FeedPost } from "@/components/post-card";
import { Alert, Button, buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { tagOptionKey } from "@/lib/company-options";
import { FEED_POST_SELECT, loadPostExtras } from "@/lib/feed-data";
import { LISTING_SELECT } from "@/lib/listing";
import { blockCompanyAction, unblockCompanyAction } from "../blocked/actions";
import { currentTime, relativeTime } from "@/lib/time";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Profile = {
  id: string;
  name: string;
  country_code: string;
  description: string | null;
  website: string | null;
  logo_path: string | null;
  size_tier: "scout" | "ranger" | "captain" | "titan";
  verification_level: "unverified" | "business_verified" | "advanced_verified";
  join_cohort: "founding" | "pioneer" | "regular";
  created_at: string;
  categories: { category: { id: string; name_en: string; name_ko: string } | null }[];
  tags: { tag: string }[];
};

type Review = {
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer: { id: string; name: string } | null;
};

const TABS = ["listings", "posts", "reviews"] as const;
type Tab = (typeof TABS)[number];
const POSTS_STEP = 20;
const POSTS_MAX = 200;

export default async function CompanyProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; n?: string }>;
}) {
  const { id } = await params;
  const { tab: tabParam, n: nParam } = await searchParams;
  // How many posts the Posts tab shows: 20, and 20 more with each "Show more" (up to 200).
  const postsShown = Math.min(POSTS_MAX, Math.max(POSTS_STEP, Math.ceil((Number.parseInt(nParam ?? "", 10) || POSTS_STEP) / POSTS_STEP) * POSTS_STEP));
  const tab: Tab = TABS.find((x) => x === tabParam) ?? "listings";
  if (!UUID.test(id)) notFound();
  const t = await getTranslations("profile");
  const tOpt = await getTranslations("options");
  const tb = await getTranslations("blocks");
  const tr = await getTranslations("report");
  const { supabase, company, locale } = await getAppContext();
  const now = currentTime();

  const { data } = await supabase
    .from("companies")
    .select(
      "id, name, country_code, description, website, logo_path, size_tier, verification_level, join_cohort, created_at, " +
        "categories:company_categories(category:categories!category_id(id, name_en, name_ko)), tags:company_tags(tag)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const p = data as unknown as Profile;
  const mine = p.id === company.id;

  const [{ data: listingRows }, { data: reviewRows }, { data: postRows }] = await Promise.all([
    supabase.from("products").select(LISTING_SELECT).eq("company_id", p.id).eq("status", "published").order("created_at", { ascending: false }).limit(20),
    supabase
      .from("reviews")
      .select("rating, comment, created_at, reviewer:companies!reviews_reviewer_company_id_fkey(id, name)")
      .eq("reviewee_company_id", p.id)
      .order("created_at", { ascending: false })
      .limit(200),
    // Only the open tab's posts are needed; one extra row tells whether there are more than we show.
    tab === "posts"
      ? supabase.from("posts").select(FEED_POST_SELECT).eq("company_id", p.id).order("created_at", { ascending: false }).limit(postsShown + 1)
      : Promise.resolve({ data: null }),
  ]);
  const allPosts = (postRows ?? []) as unknown as FeedPost[];
  const posts = allPosts.slice(0, postsShown);
  const extras = tab === "posts" ? await loadPostExtras(supabase, posts.map((x) => x.id)) : null;
  const { data: blockRow } = mine ? { data: null } : await supabase.from("blocks").select("blocked_company_id").eq("blocked_company_id", p.id).maybeSingle();
  const iBlocked = blockRow !== null;
  const listings = (listingRows ?? []) as unknown as Listing[];
  const reviews = (reviewRows ?? []) as unknown as Review[];
  const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null;

  const country = new Intl.DisplayNames([locale], { type: "region" }).of(p.country_code) ?? p.country_code;
  const since = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(p.created_at));
  const safeWebsite = p.website && /^https?:\/\//i.test(p.website) ? p.website : null;
  const industries = p.categories.map((c) => c.category).filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start gap-4">
        <CompanyLogo path={p.logo_path} name={p.name} className="h-20 w-20" />
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="break-words text-2xl font-semibold text-brand-900">{p.name}</h1>
          <p className="text-sm text-muted">
            {country} · {t("since", { date: since })}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <VerificationBadge level={p.verification_level} />
            <SizeBadge tier={p.size_tier} />
            <CohortBadge cohort={p.join_cohort} />
          </div>
        </div>
      </div>

      {mine && (
        <div className="flex flex-wrap gap-2">
          <Link href="/company/edit" className={buttonClass("secondary")}>
            {t("editProfile")}
          </Link>
          <p className="self-center text-sm text-muted">{t("yourProfile")}</p>
        </div>
      )}

      {!mine && (
        <div className="space-y-2">
          {iBlocked && <Alert tone="info">{tb("profileNotice")}</Alert>}
          <div className="flex flex-wrap gap-2">
            <form action={iBlocked ? unblockCompanyAction : blockCompanyAction}>
              <input type="hidden" name="companyId" value={p.id} />
              <Button type="submit" variant="secondary">
                {iBlocked ? tb("unblock") : tb("block")}
              </Button>
            </form>
            <Link href={`/report?type=company&id=${p.id}`} className={buttonClass("ghost")}>
              {tr("reportCompany")}
            </Link>
          </div>
        </div>
      )}

      {p.description && (
        <Card className="space-y-1.5">
          <h2 className="font-semibold text-brand-900">{t("about")}</h2>
          <p className="whitespace-pre-wrap break-words">{p.description}</p>
        </Card>
      )}

      <Card className="space-y-4">
        {p.tags.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-semibold text-brand-900">{t("capabilities")}</h2>
            <ul className="flex flex-wrap gap-2">
              {p.tags.map(({ tag }) => (
                <li key={tag} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">
                  {tOpt(tagOptionKey(tag) as Parameters<typeof tOpt>[0])}
                </li>
              ))}
            </ul>
          </div>
        )}
        {industries.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-semibold text-brand-900">{t("industries")}</h2>
            <ul className="flex flex-wrap gap-2">
              {industries.map((c) => (
                <li key={c.id} className="rounded-full bg-brand-100 px-3 py-1 text-sm text-brand-700">
                  {locale === "ko" ? c.name_ko : c.name_en}
                </li>
              ))}
            </ul>
          </div>
        )}
        {safeWebsite && (
          <p>
            <span className="text-sm text-muted">{t("website")}: </span>
            <a href={safeWebsite} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-600 underline">
              {safeWebsite.replace(/^https?:\/\//i, "")}
            </a>
          </p>
        )}
        <p className="text-sm text-muted">{t("contactPrivate")}</p>
      </Card>

      <nav aria-label={t("tabsLabel")} className="flex gap-2 border-b border-line">
        {TABS.map((k) => {
          const label = k === "listings" ? t("tabListings") : k === "posts" ? t("tabPosts") : t("reviews");
          return (
            <Link
              key={k}
              href={k === "listings" ? `/company/${p.id}` : `/company/${p.id}?tab=${k}`}
              aria-current={tab === k ? "page" : undefined}
              className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors ${
                tab === k ? "border-brand-600 text-brand-900" : "border-transparent text-muted hover:text-brand-700"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      {tab === "listings" && (
        <section className="space-y-3">
          {listings.length === 0 ? (
            <Card className="text-center text-muted">{t("noListings")}</Card>
          ) : (
            listings.map((l) => <ListingCard key={l.id} listing={l} hideCompany />)
          )}
        </section>
      )}

      {tab === "posts" && extras && (
        <section className="space-y-4">
          {posts.length === 0 ? (
            <Card className="text-center text-muted">{t("noPosts")}</Card>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                myCompanyId={company.id}
                now={now}
                interested={extras.interests.some((i) => i.post_id === post.id && i.company_id === company.id)}
                saved={extras.savedIds.has(post.id)}
                interestedBy={post.company_id === company.id ? extras.interests.filter((i) => i.post_id === post.id).map((i) => i.company?.name ?? "") : []}
                comments={extras.comments.filter((c) => c.post_id === post.id)}
              />
            ))
          )}
          {allPosts.length > postsShown &&
            (postsShown < POSTS_MAX ? (
              <Link
                href={`/company/${p.id}?tab=posts&n=${postsShown + POSTS_STEP}`}
                className="flex min-h-11 items-center justify-center rounded-lg border border-brand-600 px-4 text-brand-700 hover:bg-brand-50"
              >
                {t("postsMore")}
              </Link>
            ) : (
              <p className="text-center text-sm text-muted">{t("postsLimit", { n: POSTS_MAX })}</p>
            ))}
        </section>
      )}

      {tab === "reviews" && (
        <section className="space-y-3">
          {average !== null && (
            <p className="text-base text-muted">
              ★ {average.toFixed(1)} ({reviews.length})
            </p>
          )}
          {reviews.length === 0 ? (
            <Card className="text-center text-muted">{t("noReviews")}</Card>
          ) : (
            reviews
              .filter((r) => r.comment)
              .slice(0, 5)
              .map((r, i) => (
                <Card key={i} className="space-y-1 p-4">
                  <p className="text-sm">
                    <span aria-label={t("stars", { n: r.rating })}>{"★".repeat(r.rating)}</span>
                    <span className="text-brand-300">{"★".repeat(5 - r.rating)}</span>
                    <span className="ml-2 text-muted">
                      {r.reviewer?.name} · {relativeTime(new Date(r.created_at), locale, now)}
                    </span>
                  </p>
                  <p className="whitespace-pre-wrap break-words">{r.comment}</p>
                </Card>
              ))
          )}
        </section>
      )}
    </div>
  );
}
