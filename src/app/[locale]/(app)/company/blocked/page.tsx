import { getTranslations } from "next-intl/server";
import { Alert, Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { unblockCompanyAction } from "./actions";

type Row = { blocked_company_id: string; created_at: string; company: { id: string; name: string; country_code: string } | null };

export default async function BlockedCompaniesPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const t = await getTranslations("blocks");
  const { supabase, locale } = await getAppContext();
  const { data } = await supabase
    .from("blocks")
    .select("blocked_company_id, created_at, company:companies!blocks_blocked_company_id_fkey(id, name, country_code)")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const country = (c: string) => new Intl.DisplayNames([locale], { type: "region" }).of(c) ?? c;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/company" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <p className="text-muted">{t("intro")}</p>
      {(done === "blocked" || done === "unblocked") && <Alert tone="info">{t(done === "blocked" ? "doneBlocked" : "doneUnblocked")}</Alert>}
      {done === "failed" && <Alert>{t("failed")}</Alert>}
      {rows.length === 0 ? (
        <Card className="text-center text-muted">{t("empty")}</Card>
      ) : (
        rows.map((r) => (
          <Card key={r.blocked_company_id} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-semibold text-brand-900">
                {r.company ? <Link href={`/company/${r.company.id}`} className="hover:underline">{r.company.name}</Link> : t("unknownCompany")}
              </p>
              {r.company && <p className="text-sm text-muted">{country(r.company.country_code)}</p>}
            </div>
            <form action={unblockCompanyAction}>
              <input type="hidden" name="companyId" value={r.blocked_company_id} />
              <Button type="submit" variant="secondary">
                {t("unblock")}
              </Button>
            </form>
          </Card>
        ))
      )}
    </div>
  );
}
