import { useLocale, useTranslations } from "next-intl";
import { CommentForm } from "@/components/comment-form";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { Button, buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import {
  deleteCommentAction,
  deletePostAction,
  toggleInterestAction,
  toggleSaveAction,
} from "@/app/[locale]/(app)/actions";
import { PriceLine, KIND_TONE as LISTING_TONE } from "@/components/listing-card";
import { MAX_POST_IMAGES, type FeedProduct, type FeedRfq, type PostKind } from "@/lib/feed";
import { productImageUrl } from "@/lib/storage";
import { formatMoney } from "@/lib/money";
import { relativeTime } from "@/lib/time";

export type FeedComment = {
  id: string;
  post_id: string;
  parent_id: string | null;
  body: string;
  company_id: string;
  company: { name: string } | null;
};

export type FeedPost = {
  id: string;
  kind: PostKind;
  body: string;
  image_paths?: string[];
  created_at: string;
  expires_at: string | null;
  company_id: string;
  rfq?: FeedRfq | null;
  product?: FeedProduct | null;
  company: {
    id: string;
    name: string;
    country_code: string;
    size_tier: "scout" | "ranger" | "captain" | "titan";
    verification_level: "unverified" | "business_verified" | "advanced_verified";
    company_categories: { category_id: string }[];
  } | null;
};

const KIND_TONE: Record<PostKind, string> = {
  sell: "bg-sky-100 text-sky-800",
  buy: "bg-amber-100 text-amber-800",
  deal: "bg-rose-100 text-rose-800",
  news: "bg-brand-100 text-brand-700",
  done: "bg-emerald-100 text-emerald-800",
};

export function PostCard({
  post,
  myCompanyId,
  now,
  interested,
  saved,
  interestedBy,
  comments,
}: {
  post: FeedPost;
  myCompanyId: string;
  now: number;
  interested: boolean;
  saved: boolean;
  interestedBy: string[]; // company names; only filled for the author's own posts
  comments: FeedComment[];
}) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const mine = post.company_id === myCompanyId;
  const country = post.company
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(post.company.country_code) ?? post.company.country_code)
    : "";
  const ended = post.kind === "deal" && post.expires_at !== null && new Date(post.expires_at).getTime() <= now;

  const top = comments.filter((c) => c.parent_id === null);
  const repliesOf = (id: string) => comments.filter((c) => c.parent_id === id);

  const commentRow = (c: FeedComment) => (
    <div key={c.id} className="flex items-start justify-between gap-2">
      <p className="min-w-0 text-sm">
        <span className="font-medium text-brand-900">{c.company?.name}</span>{" "}
        <span className="whitespace-pre-wrap break-words text-ink">{c.body}</span>
      </p>
      <div className="flex shrink-0 items-center gap-1">
        {c.company_id !== myCompanyId && (
          <Link href={`/report?type=comment&id=${c.id}`} className="inline-flex min-h-8 items-center px-1 text-xs text-muted underline hover:text-danger">
            {t("report")}
          </Link>
        )}
        {(c.company_id === myCompanyId || mine) && (
          <form action={deleteCommentAction}>
            <input type="hidden" name="id" value={c.id} />
            <button type="submit" className="min-h-8 px-1 text-xs text-muted underline hover:text-danger">
              {t("commentDelete")}
            </button>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <Card className="space-y-3" role="article">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate font-semibold text-brand-900">
            {post.company ? (
              <Link href={`/company/${post.company.id}`} className="hover:underline">
                {post.company.name}
              </Link>
            ) : null}
            {mine && <span className="ml-2 text-xs font-normal text-muted">{t("yourPost")}</span>}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted">{country}</span>
            {post.company && <VerificationBadge level={post.company.verification_level} />}
            {post.company && <SizeBadge tier={post.company.size_tier} />}
          </div>
        </div>
        <div className="shrink-0 space-y-1 text-right">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${KIND_TONE[post.kind]}`}>
            {t(`kinds.${post.kind}`)}
          </span>
          <p className="text-xs text-muted">{relativeTime(new Date(post.created_at), locale, now)}</p>
        </div>
      </header>

      <p className="whitespace-pre-wrap break-words">{post.body}</p>

      {(post.image_paths ?? []).length > 0 && <PostPhotos paths={post.image_paths ?? []} />}

      {(post.kind === "sell" || post.kind === "deal") && <ProductBlock post={post} mine={mine} locale={locale} />}

      {post.kind === "buy" && (
        <RfqBlock post={post} mine={mine} now={now} locale={locale} />
      )}

      {post.kind === "deal" && post.expires_at && (
        <p className={`text-sm font-medium ${ended ? "text-muted" : "text-rose-700"}`}>
          {ended ? t("dealEnded") : t("dealEnds", { when: relativeTime(new Date(post.expires_at), locale, now) })}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!mine && (
          <form action={toggleInterestAction}>
            <input type="hidden" name="postId" value={post.id} />
            <input type="hidden" name="intent" value={interested ? "remove" : "add"} />
            <Button type="submit" variant={interested ? "primary" : "secondary"} aria-pressed={interested}>
              {interested ? t("interested") : t("interest")}
            </Button>
          </form>
        )}
        <form action={toggleSaveAction}>
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="intent" value={saved ? "remove" : "add"} />
          <Button type="submit" variant="ghost" aria-pressed={saved}>
            {saved ? t("saved") : t("save")}
          </Button>
        </form>
        {!mine && (
          <Link href={`/report?type=post&id=${post.id}`} className="inline-flex min-h-11 items-center px-2 text-sm text-muted underline hover:text-danger">
            {t("report")}
          </Link>
        )}
      </div>
      {!mine && !interested && <p className="text-xs text-muted">{t("interestHint")}</p>}

      {mine && interestedBy.length > 0 && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">
            {t("interestedCompanies", { count: interestedBy.length })}
          </summary>
          <ul className="list-disc space-y-0.5 pl-5 text-ink">
            {interestedBy.map((name, i) => (
              <li key={`${name}-${i}`}>{name}</li>
            ))}
          </ul>
        </details>
      )}

      <details className="border-t border-line text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-medium text-brand-700">
          {t("comments", { count: comments.length })}
        </summary>
        <div className="space-y-3 pb-1">
          {top.length === 0 && <p className="text-muted">{t("noComments")}</p>}
          {top.map((c) => (
            <div key={c.id} className="space-y-2">
              {commentRow(c)}
              {repliesOf(c.id).length > 0 && (
                <div className="space-y-2 border-l-2 border-line pl-3">{repliesOf(c.id).map(commentRow)}</div>
              )}
              <details className="pl-3">
                <summary className="min-h-8 cursor-pointer text-xs text-muted underline">{t("reply")}</summary>
                <div className="pt-2">
                  <CommentForm postId={post.id} parentId={c.id} placeholder={t("replyPlaceholder")} submitLabel={t("send")} />
                </div>
              </details>
            </div>
          ))}
          <CommentForm postId={post.id} placeholder={t("askPlaceholder")} submitLabel={t("ask")} />
        </div>
      </details>

      {mine && (
        <details className="text-sm">
          <summary className="min-h-8 cursor-pointer text-xs text-muted underline">{t("delete")}</summary>
          <form action={deletePostAction} className="flex items-center gap-3 pt-2">
            <input type="hidden" name="id" value={post.id} />
            <span className="text-muted">{t("deleteConfirm")}</span>
            <Button type="submit" variant="secondary">
              {t("deleteYes")}
            </Button>
          </form>
        </details>
      )}
    </Card>
  );
}

/** The request a buy post is about, with the one action sellers take: send a quote. */
/** The post's own photos: one wide picture, or a two-column grid. Tapping one opens it full size in a new tab. */
function PostPhotos({ paths }: { paths: string[] }) {
  const t = useTranslations("feed");
  const shown = paths.slice(0, MAX_POST_IMAGES);
  return (
    <ul className={`grid gap-1.5 ${shown.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
      {shown.map((p, i) => {
        const wide = shown.length === 1 || (shown.length === 3 && i === 0);
        return (
          <li key={p} className={`overflow-hidden rounded-lg border border-line bg-brand-50 ${wide ? "col-span-full aspect-[4/3] sm:aspect-[16/9]" : "aspect-square"}`}>
            <a href={productImageUrl(p)} target="_blank" rel="noopener noreferrer" className="block h-full w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={productImageUrl(p)} alt={t("photoAlt", { n: i + 1 })} className="h-full w-full object-cover" loading="lazy" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function RfqBlock({ post, mine, now, locale }: { post: FeedPost; mine: boolean; now: number; locale: string }) {
  const t = useTranslations("feed.rfq");
  const r = post.rfq ?? null;
  const open = r !== null && r.status === "open" && !(r.expires_at && new Date(r.expires_at).getTime() <= now);

  if (!r) {
    // Closed requests are visible to the buyer and to sellers who quoted; for everyone else the row is hidden.
    return <p className="rounded-lg border border-line bg-brand-50 p-3 text-sm text-muted">{t("ended")}</p>;
  }
  const facts = [
    r.quantity ? t("qty", { qty: `${r.quantity.toLocaleString(locale)}${r.unit ? ` ${r.unit}` : ""}` }) : null,
    r.target_unit_price_minor !== null ? t("target", { price: formatMoney(r.target_unit_price_minor, r.currency, locale) }) : null,
    r.needed_by ? t("neededBy", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(r.needed_by)) }) : null,
    r.ship_to_country ? t("shipTo", { country: new Intl.DisplayNames([locale], { type: "region" }).of(r.ship_to_country) ?? r.ship_to_country }) : null,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-2 rounded-lg border border-line bg-brand-50 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{t("title")}</p>
      <p className="font-medium text-ink">{r.title}</p>
      {facts.length > 0 && <p className="text-sm text-muted">{facts.join(" · ")}</p>}
      {open ? (
        <Link href={`/deals/${r.id}`} className={buttonClass(mine ? "secondary" : "primary")}>
          {mine ? t("viewMine") : t("sendQuote")}
        </Link>
      ) : (
        <p className="text-sm text-muted">{t(`status.${r.status}`)}</p>
      )}
    </div>
  );
}

/** The product or service a sell post is about, with the one action buyers take: request a quote. */
function ProductBlock({ post, mine, locale }: { post: FeedPost; mine: boolean; locale: string }) {
  const t = useTranslations("feed.product");
  const tm = useTranslations("market");
  const p = post.product ?? null;
  if (!p || p.status !== "published") {
    // Unpublished listings are visible to their owner only; for everyone else the row is hidden.
    return <p className="rounded-lg border border-line bg-brand-50 p-3 text-sm text-muted">{t("ended")}</p>;
  }
  return (
    <div className="space-y-3 rounded-lg border border-line bg-brand-50 p-3">
      <div className="flex gap-3">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
          {p.image_paths[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={productImageUrl(p.image_paths[0])} alt="" className="h-full w-full object-cover" loading="lazy" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${LISTING_TONE[p.kind]}`}>{tm(`kinds.${p.kind}`)}</span>
          <Link href={`/market/${p.id}`} className="block line-clamp-2 font-medium text-ink hover:underline">
            {p.title}
          </Link>
          <PriceLine listing={p} />
          <p className="text-sm text-muted">{tm("moq", { qty: p.min_order_qty.toLocaleString(locale) })}</p>
        </div>
      </div>
      {mine ? (
        <Link href={`/market/${p.id}`} className={buttonClass("secondary")}>
          {t("viewMine")}
        </Link>
      ) : (
        <Link href={{ pathname: "/deals/new", query: { product: p.id } }} className={buttonClass("primary")}>
          {t("requestQuote")}
        </Link>
      )}
    </div>
  );
}
