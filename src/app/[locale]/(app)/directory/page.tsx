import { getTranslations } from "next-intl/server";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { CompanyLogo } from "@/components/company-logo";
import { Button, Card, Input, Select } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { getCategoryGroups } from "@/lib/categories";
import { ROLE_TAGS } from "@/lib/company-options";
import { countryOptions } from "@/lib/countries";

const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = { q?: string; country?: string; category?: string; role?: string; verified?: string; page?: string };

type Row = {
  id: string;
  name: string;
  country_code: string;
  description: string | null;
  logo_path: string | null;
  size_tier: "scout" | "ranger" | "captain" | "titan";
  verification_level: "unverified" | "business_verified" | "advanced_verified";
};

/** The directory: every company, searchable by name, country, industry, role and verification. */
export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Params> }) {
  const t = await getTranslations("directory");
  const tOpt = await getTranslations("options");
  const params = await searchParams;
  const { supabase, company, locale } = await getAppContext();

  // Characters with special meaning in a PostgREST filter are dropped from the search text.
  const q = (params.q ?? "").replace(/["%*,()\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  const countries = countryOptions(locale);
  const country = countries.some((c) => c.code === params.country) ? (params.country as string) : null;
  const groups = await getCategoryGroups(supabase, locale);
  const categoryId = params.category && UUID.test(params.category) ? params.category : null;
  const categoryIds = categoryId ? (groups.find((g) => g.id === categoryId)?.children.map((c) => c.id) ?? [categoryId]) : null;
  const role = (ROLE_TAGS as readonly string[]).includes(params.role ?? "") ? (params.role as string) : null;
  const verifiedOnly = params.verified === "1";
  const page = Math.max(1, Math.min(500, Number.parseInt(params.page ?? "1", 10) || 1));

  // Companies I blocked stay out of the list (the block hides them both ways elsewhere in the app).
  const { data: blockRows } = await supabase.from("blocks").select("blocked_company_id");
  const hidden = [company.id, ...(blockRows ?? []).map((b) => b.blocked_company_id as string)];

  // `!inner` makes an industry or role filter drop companies without a match instead of just emptying the embed.
  const select =
    "id, name, country_code, description, logo_path, size_tier, verification_level" +
    (categoryIds ? ", company_categories!inner(category_id)" : "") +
    (role ? ", company_tags!inner(tag)" : "");
  let query = supabase
    .from("companies")
    .select(select)
    .not("id", "in", `(${hidden.join(",")})`)
    .order("verification_level", { ascending: false })
    .order("name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE); // one extra row tells whether a next page exists
  if (q) query = query.ilike("name", `%${q}%`);
  if (country) query = query.eq("country_code", country);
  if (categoryIds) query = query.in("company_categories.category_id", categoryIds);
  if (role) query = query.eq("company_tags.tag", role);
  if (verifiedOnly) query = query.neq("verification_level", "unverified");

  const { data } = await query;
  const all = (data ?? []) as unknown as Row[];
  const rows = all.slice(0, PAGE_SIZE);
  const hasNext = all.length > PAGE_SIZE;
  const filtered = Boolean(q || country || categoryId || role || verifiedOnly);

  const names = new Intl.DisplayNames([locale], { type: "region" });
  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (country) sp.set("country", country);
    if (categoryId) sp.set("category", categoryId);
    if (role) sp.set("role", role);
    if (verifiedOnly) sp.set("verified", "1");
    if (p > 1) sp.set("page", String(p));
    const s = sp.toString();
    return s ? `/directory?${s}` : "/directory";
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>

      <form method="get" className="space-y-2" role="search">
        <div className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} maxLength={60} />
          <Button type="submit">{t("search")}</Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select name="country" defaultValue={country ?? ""} aria-label={t("country")}>
            <option value="">{t("allCountries")}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select name="category" defaultValue={categoryId ?? ""} aria-label={t("industry")}>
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
          <Select name="role" defaultValue={role ?? ""} aria-label={t("role")}>
            <option value="">{t("allRoles")}</option>
            {ROLE_TAGS.map((r) => (
              <option key={r} value={r}>
                {tOpt(`role.${r}`)}
              </option>
            ))}
          </Select>
          <label className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm">
            <input type="checkbox" name="verified" value="1" defaultChecked={verifiedOnly} className="h-4 w-4" />
            {t("verifiedOnly")}
          </label>
        </div>
      </form>

      {rows.length === 0 ? (
        <Card className="space-y-3 text-center text-muted">
          <p>{filtered ? t("emptyFiltered") : t("empty")}</p>
          {filtered && (
            <Link href="/directory" className="inline-block text-brand-600 underline">
              {t("clear")}
            </Link>
          )}
        </Card>
      ) : (
        <ul className="space-y-3">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/company/${c.id}`} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                <Card className="flex items-start gap-3 p-4 transition-colors hover:bg-brand-50">
                  <CompanyLogo path={c.logo_path} name={c.name} className="h-14 w-14" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="break-words font-semibold text-brand-900">{c.name}</p>
                    <p className="text-sm text-muted">{names.of(c.country_code) ?? c.country_code}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <VerificationBadge level={c.verification_level} />
                      <SizeBadge tier={c.size_tier} />
                    </div>
                    {c.description && <p className="line-clamp-2 break-words text-sm text-ink">{c.description}</p>}
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || hasNext) && (
        <nav className="flex items-center justify-between gap-3" aria-label={t("pages")}>
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="inline-flex min-h-11 items-center text-brand-600 underline">
              {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">{t("page", { n: page })}</span>
          {hasNext ? (
            <Link href={pageHref(page + 1)} className="inline-flex min-h-11 items-center text-brand-600 underline">
              {t("next")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
