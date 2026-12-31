import { getLocale, getTranslations } from "next-intl/server";
import { CompanyLogo } from "@/components/company-logo";
import { buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getIsAdmin } from "@/lib/admin";
import { CohortBadge, SizeBadge, VerificationBadge } from "@/components/badges";
import { getAppContext } from "@/lib/app-context";

export default async function CompanyPage() {
  const locale = await getLocale();
  const t = await getTranslations("home");
  const tp = await getTranslations("profile");
  const tv = await getTranslations("verification");
  const ta = await getTranslations("admin");
  const tacc = await getTranslations("account.delete");
  const tblock = await getTranslations("blocks");
  const isAdmin = await getIsAdmin();
  const { supabase, company } = await getAppContext();

  const { data: logoRow } = await supabase.from("companies").select("logo_path").eq("id", company.id).maybeSingle();
  const { data: balance } = await supabase.rpc("credit_balance", { p_company_id: company.id });
  const country = new Intl.DisplayNames([locale], { type: "region" }).of(company.country_code) ?? company.country_code;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-brand-900">{t("welcome", { company: company.name })}</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-semibold text-brand-900">{t("profileTitle")}</h2>
          <div className="flex items-center gap-3">
            <CompanyLogo path={(logoRow?.logo_path as string | null) ?? null} name={company.name} className="h-14 w-14" />
            <p className="text-lg font-medium">{company.name}</p>
          </div>
          <p className="text-sm text-muted">{country}</p>
          <div className="flex flex-wrap gap-2">
            <VerificationBadge level={company.verification_level} />
            <SizeBadge tier={company.size_tier} />
            <CohortBadge cohort={company.join_cohort} />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href={`/company/${company.id}`} className={buttonClass("secondary")}>
              {tp("view")}
            </Link>
            <Link href="/company/edit" className={buttonClass("ghost")}>
              {tp("editProfile")}
            </Link>
          </div>
        </Card>

        <Card className="space-y-2">
          <h2 className="font-semibold text-brand-900">{t("creditsTitle")}</h2>
          <p className="text-4xl font-semibold tabular-nums text-brand-900">{typeof balance === "number" ? balance : 0}</p>
          <p className="text-sm text-muted">{t("creditsHint")}</p>
        </Card>
      </div>

      <Card className="space-y-2">
        <h2 className="font-semibold text-brand-900">{tv("title")}</h2>
        <p className="text-sm text-muted">{tv(`levelInfo.${company.verification_level}`)}</p>
        <Link href="/company/verification" className={buttonClass("secondary")}>
          {company.verification_level === "advanced_verified" ? tv("manage") : tv("apply")}
        </Link>
      </Card>
      <Card className="space-y-2">
        <h2 className="font-semibold text-brand-900">{tblock("link")}</h2>
        <p className="text-sm text-muted">{tblock("linkHint")}</p>
        <Link href="/company/blocked" className={buttonClass("secondary")}>
          {tblock("link")}
        </Link>
      </Card>
      <Card className="space-y-2">
        <h2 className="font-semibold text-brand-900">{tacc("link")}</h2>
        <p className="text-sm text-muted">{tacc("linkHint")}</p>
        <Link href="/account/delete" className={buttonClass("secondary")}>
          {tacc("link")}
        </Link>
      </Card>
      {isAdmin && (
        <Card className="space-y-2">
          <h2 className="font-semibold text-brand-900">{ta("manage")}</h2>
          <p className="text-sm text-muted">{ta("manageHint")}</p>
          <Link href="/admin/verifications" className={buttonClass("secondary")}>
            {ta("manage")}
          </Link>
          <Link href="/admin/reports" className={buttonClass("secondary")}>
            {ta("manageReports")}
          </Link>
          <Link href="/admin/errors" className={buttonClass("secondary")}>
            {ta("manageErrors")}
          </Link>
        </Card>
      )}
    </div>
  );
}
