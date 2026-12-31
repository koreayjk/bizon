import { getTranslations } from "next-intl/server";
import { VerificationBadge } from "@/components/badges";
import { VerificationForm } from "@/components/verification-form";
import { Alert, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { APPLICATION_SELECT, nextLevel, type Application, type VerificationLevel } from "@/lib/verification";
import { currentTime, relativeTime } from "@/lib/time";
import { settingDefaults } from "@config/defaults";

export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  const t = await getTranslations("verification");
  const { supabase, company, locale } = await getAppContext();
  const now = currentTime();

  const [{ data: companyRow }, { data: rows }, { data: setting }] = await Promise.all([
    supabase.from("companies").select("verification_level").eq("id", company.id).single(),
    supabase.from("verifications").select(APPLICATION_SELECT).eq("company_id", company.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("app_settings").select("value").eq("key", "verification.max_documents").maybeSingle(),
  ]);
  const level = ((companyRow?.verification_level as VerificationLevel | undefined) ?? company.verification_level) as VerificationLevel;
  const applications = (rows ?? []) as unknown as Application[];
  const maxDocs = typeof setting?.value === "number" ? setting.value : settingDefaults["verification.max_documents"];

  const target = nextLevel(level);
  const pending = target ? applications.find((a) => a.status === "pending" && a.requested_level === target) : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/company" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      {sent === "1" && <Alert tone="info">{t("sent")}</Alert>}

      <Card className="space-y-2">
        <p className="text-sm text-muted">{t("current")}</p>
        <VerificationBadge level={level} />
        <p className="text-sm text-muted">{t(`levelInfo.${level}`)}</p>
      </Card>

      {target === null && <Card className="text-center text-muted">{t("maxed")}</Card>}

      {target && pending && (
        <Card className="space-y-1.5">
          <h2 className="font-semibold text-brand-900">{t("pendingTitle", { level: t(`levels.${target}`) })}</h2>
          <p className="text-sm text-muted">{t("pendingBody")}</p>
        </Card>
      )}

      {target && !pending && (
        <Card className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="font-semibold text-brand-900">{t("applyTitle", { level: t(`levels.${target}`) })}</h2>
            <p className="text-sm text-muted">{t(`requirements.${target}`)}</p>
            <p className="text-sm text-muted">{t("privateNote")}</p>
          </div>
          <VerificationForm companyId={company.id} level={target} maxDocs={maxDocs} />
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold text-brand-900">{t("history")}</h2>
        {applications.length === 0 ? (
          <Card className="text-center text-muted">{t("noHistory")}</Card>
        ) : (
          applications.map((a) => (
            <Card key={a.id} className="space-y-1.5 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${a.status === "approved" ? "bg-green-100 text-green-800" : a.status === "rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}
                >
                  {t(`status.${a.status}`)}
                </span>
                <span className="font-medium text-ink">{t(`levels.${a.requested_level}`)}</span>
              </div>
              <p className="text-sm text-muted">
                {t("submitted", { when: relativeTime(new Date(a.created_at), locale, now) })} · {t("docCount", { n: a.document_paths.length })}
              </p>
              {a.review_note && (
                <p className="whitespace-pre-wrap break-words text-sm">
                  <span className="text-muted">{t("reviewNote")}: </span>
                  {a.review_note}
                </p>
              )}
            </Card>
          ))
        )}
      </section>
    </div>
  );
}
