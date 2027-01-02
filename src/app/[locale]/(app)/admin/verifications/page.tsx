import { getTranslations } from "next-intl/server";
import { VerificationBadge } from "@/components/badges";
import { ReviewVerificationForm } from "@/components/review-verification-form";
import { Alert, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin";
import { currentTime, relativeTime } from "@/lib/time";
import { APPLICATION_SELECT, type Application, type VerificationLevel } from "@/lib/verification";

type Row = Application & {
  company: { id: string; name: string; country_code: string; verification_level: VerificationLevel } | null;
};

const SELECT = `${APPLICATION_SELECT}, company:companies!company_id(id, name, country_code, verification_level)`;
const SIGNED_SECONDS = 600;

export default async function AdminVerificationsPage({ searchParams }: { searchParams: Promise<{ tab?: string; done?: string }> }) {
  const { tab, done } = await searchParams;
  const reviewed = tab === "reviewed";
  const t = await getTranslations("admin.verifications");
  const tv = await getTranslations("verification");
  const { supabase, locale } = await requireAdmin();
  const now = currentTime();

  const query = supabase.from("verifications").select(SELECT);
  const { data } = reviewed
    ? await query.neq("status", "pending").order("reviewed_at", { ascending: false }).limit(30)
    : await query.eq("status", "pending").order("created_at", { ascending: true }).limit(50);
  const rows = (data ?? []) as unknown as Row[];

  // Documents are private; the admin opens them through short-lived signed links.
  const links = new Map<string, string>();
  const paths = rows.flatMap((r) => r.document_paths);
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage.from("verification-docs").createSignedUrls(paths, SIGNED_SECONDS);
    for (const s of signed ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  const country = (c: string) => new Intl.DisplayNames([locale], { type: "region" }).of(c) ?? c;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/company" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>

      {(done === "approved" || done === "rejected") && <Alert tone="info">{t(done === "approved" ? "doneApproved" : "doneRejected")}</Alert>}

      <nav aria-label={t("title")} className="flex gap-2">
        {(["pending", "reviewed"] as const).map((k) => {
          const active = (k === "reviewed") === reviewed;
          return (
            <Link
              key={k}
              href={k === "reviewed" ? "/admin/verifications?tab=reviewed" : "/admin/verifications"}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm ${active ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink"}`}
            >
              {t(k === "reviewed" ? "tabReviewed" : "tabPending")}
            </Link>
          );
        })}
      </nav>

      {rows.length === 0 ? (
        <Card className="text-center text-muted">{t(reviewed ? "emptyReviewed" : "emptyPending")}</Card>
      ) : (
        rows.map((r) => (
          <Card key={r.id} className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-lg font-semibold text-brand-900">
                {r.company ? (
                  <Link href={`/company/${r.company.id}`} className="hover:underline">
                    {r.company.name}
                  </Link>
                ) : (
                  t("unknownCompany")
                )}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {r.company && <span className="text-sm text-muted">{country(r.company.country_code)}</span>}
                {r.company && <VerificationBadge level={r.company.verification_level} />}
              </div>
              <p className="text-sm">
                <span className="text-muted">{t("requests")}: </span>
                <span className="font-medium">{tv(`levels.${r.requested_level}`)}</span>
              </p>
              <p className="text-sm text-muted">{t("submitted", { when: relativeTime(new Date(r.created_at), locale, now) })}</p>
            </div>

            {r.applicant_note && (
              <p className="whitespace-pre-wrap break-words text-sm">
                <span className="text-muted">{t("applicantNote")}: </span>
                {r.applicant_note}
              </p>
            )}

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-ink">{t("documents", { n: r.document_paths.length })}</p>
              <ul className="space-y-1.5">
                {r.document_paths.map((p, i) => {
                  const href = links.get(p);
                  return (
                    <li key={p}>
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-brand-600 underline">
                          {t("openDocument", { n: i + 1, type: p.split(".").pop()?.toUpperCase() ?? "" })}
                        </a>
                      ) : (
                        <span className="text-sm text-muted">{t("documentMissing", { n: i + 1 })}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted">{t("linkExpiry", { min: SIGNED_SECONDS / 60 })}</p>
            </div>

            {reviewed ? (
              <div className="space-y-1 border-t border-line pt-3 text-sm">
                <p>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${r.status === "approved" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                  >
                    {tv(`status.${r.status}`)}
                  </span>
                  {r.reviewed_at && <span className="ml-2 text-muted">{relativeTime(new Date(r.reviewed_at), locale, now)}</span>}
                </p>
                {r.review_note && (
                  <p className="whitespace-pre-wrap break-words">
                    <span className="text-muted">{tv("reviewNote")}: </span>
                    {r.review_note}
                  </p>
                )}
              </div>
            ) : (
              <ReviewVerificationForm id={r.id} levelLabel={tv(`levels.${r.requested_level}`)} />
            )}
          </Card>
        ))
      )}
    </div>
  );
}
