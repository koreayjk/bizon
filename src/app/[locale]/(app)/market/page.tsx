import { getTranslations } from "next-intl/server";
import { ListingCard, type Listing } from "@/components/listing-card";
import { buttonClass, Button, Card, Input, Select } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { getCategoryGroups } from "@/lib/categories";
import { isListingKind, LISTING_KINDS, LISTING_SELECT } from "@/lib/listing";

const PAGE_SIZE = 40;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = { q?: string; kind?: string; category?: string };

export default async function MarketPage({ searchParams }: { searchParams: Promise<Params> }) {
  const t = await getTranslations("market");
  const td = await getTranslations("directory");
  const params = await searchParams;
  const { supabase, locale } = await getAppContext();

  // Characters with special meaning in a PostgREST filter are dropped from the search text.
  const q = (params.q ?? "").replace(/["%*,()\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  const kind = isListingKind(params.kind) ? params.kind : null;
  const groups = await getCategoryGroups(supabase, locale);
  const categoryId = params.category && UUID.test(params.category) ? params.category : null;
  // A major industry includes all of its minor ones.
  const categoryIds = categoryId
    ? (groups.find((g) => g.id === categoryId)?.children.map((c) => c.id) ?? [categoryId])
    : null;

  let query = supabase
    .from("products")
    .select(LISTING_SELECT)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE);
  if (kind) query = query.eq("kind", kind);
  if (categoryIds) query = query.in("category_id", categoryIds);
  if (q) query = query.or(`title.ilike."*${q}*",description.ilike."*${q}*"`);

  const { data } = await query;
  const listings = (data ?? []) as unknown as Listing[];
  const filtered = Boolean(q || kind || categoryId);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
        <div className="flex shrink-0 gap-2 whitespace-nowrap">
          <Link href="/directory" className={buttonClass("secondary")}>
            {td("link")}
          </Link>
          <Link href="/market/mine" className={buttonClass("secondary")}>
            {t("mine")}
          </Link>
          <Link href="/market/new" className={buttonClass("primary")}>
            {t("newListing")}
          </Link>
        </div>
      </div>

      <form method="get" className="space-y-2" role="search">
        <div className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} maxLength={60} />
          <Button type="submit">{t("search")}</Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select name="kind" defaultValue={kind ?? ""} aria-label={t("form.kind")}>
            <option value="">{t("allKinds")}</option>
            {LISTING_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kindsPlural.${k}`)}
              </option>
            ))}
          </Select>
          <Select name="category" defaultValue={categoryId ?? ""} aria-label={t("form.category")}>
            <option value="">{t("allIndustries")}</option>
            {groups.map((g) => (
              <optgroup key={g.id} label={g.name}>
                <option value={g.id}>{g.name}</option>
                {g.children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
      </form>

      {listings.length === 0 ? (
        <Card className="space-y-3 text-center text-muted">
          <p>{t("empty")}</p>
          {filtered && (
            <Link href="/market" className="inline-block text-brand-600 underline">
              {t("clear")}
            </Link>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      )}
    </div>
  );
}
