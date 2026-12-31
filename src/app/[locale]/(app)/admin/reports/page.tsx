import { getTranslations } from "next-intl/server";
import { Alert, Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin";
import { currentTime, relativeTime } from "@/lib/time";
import { isReportReason, isReportTarget, type ReportTarget } from "@/lib/reports";
import { resolveReportAction } from "./actions";

type Row = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  note: string | null;
  status: "open" | "removed" | "dismissed";
  created_at: string;
  reporter: { id: string; name: string } | null;
  target_company: { id: string; name: string } | null;
};

const SELECT =
  "id, target_type, target_id, reason, note, status, created_at, " +
  "reporter:companies!reports_reporter_company_id_fkey(id, name), target_company:companies!reports_target_company_id_fkey(id, name)";
const clip = (s: string) => (s.length > 300 ? `${s.slice(0, 300)}…` : s);

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ tab?: string; done?: string }> }) {
  const { tab, done } = await searchParams;
  const resolved = tab === "resolved";
  const t = await getTranslations("admin.reports");
  const tr = await getTranslations("report");
  const { supabase, locale } = await requireAdmin();
  const now = currentTime();

  const query = supabase.from("reports").select(SELECT);
  const { data } = resolved
    ? await query.neq("status", "open").order("resolved_at", { ascending: false }).limit(30)
    : await query.eq("status", "open").order("created_at", { ascending: true }).limit(50);
  const rows = (data ?? []) as unknown as Row[];

  // The content itself, so the admin can judge without leaving the page.
  const ids = (type: ReportTarget) => rows.filter((r) => r.target_type === type).map((r) => r.target_id);
  const [posts, comments, listings] = await Promise.all([
    ids("post").length ? supabase.from("posts").select("id, body").in("id", ids("post")) : { data: [] },
    ids("comment").length ? supabase.from("post_comments").select("id, body").in("id", ids("comment")) : { data: [] },
    ids("listing").length ? supabase.from("products").select("id, title").in("id", ids("listing")) : { data: [] },
  ]);
  const content = new Map<string, string>();
  for (const p of (posts.data ?? []) as { id: string; body: string }[]) content.set(p.id, p.body);
  for (const c of (comments.data ?? []) as { id: string; body: string }[]) content.set(c.id, c.body);
  for (const l of (listings.data ?? []) as { id: string; title: string }[]) content.set(l.id, l.title);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/company" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      {(done === "removed" || done === "dismissed") && <Alert tone="info">{t(done === "removed" ? "doneRemoved" : "doneDismissed")}</Alert>}
      {done === "failed" && <Alert>{t("failed")}</Alert>}

      <nav aria-label={t("title")} className="flex gap-2">
        {(["open", "resolved"] as const).map((k) => {
          const active = (k === "resolved") === resolved;
          return (
            <Link
              key={k}
              href={k === "resolved" ? "/admin/reports?tab=resolved" : "/admin/reports"}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm ${active ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink"}`}
            >
              {t(k === "resolved" ? "tabResolved" : "tabOpen")}
            </Link>
          );
        })}
      </nav>

      {rows.length === 0 ? (
        <Card className="text-center text-muted">{t(resolved ? "emptyResolved" : "emptyOpen")}</Card>
      ) : (
        rows.map((r) => {
          const type = isReportTarget(r.target_type) ? r.target_type : "post";
          const text = content.get(r.target_id);
          return (
            <Card key={r.id} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-medium text-brand-700">{tr(`targets.${type}`)}</span>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                  {isReportReason(r.reason) ? tr(`reasons.${r.reason}`) : r.reason}
                </span>
                <span className="text-xs text-muted">{relativeTime(new Date(r.created_at), locale, now)}</span>
              </div>
              <p className="whitespace-pre-wrap break-words text-ink">{text ? clip(text) : type === "company" ? (r.target_company?.name ?? "") : t("contentGone")}</p>
              <p className="text-sm text-muted">
                {t("about")}{" "}
                {r.target_company ? <Link href={`/company/${r.target_company.id}`} className="underline">{r.target_company.name}</Link> : "—"}
                {" · "}
                {t("reportedBy", { name: r.reporter?.name ?? "—" })}
              </p>
              {r.note && <p className="rounded-lg bg-brand-50 p-3 text-sm text-ink">{r.note}</p>}
              {r.status === "open" ? (
                <form action={resolveReportAction} className="flex flex-wrap gap-2 border-t border-line pt-3">
                  <input type="hidden" name="id" value={r.id} />
                  {type !== "company" && (
                    <Button type="submit" name="decision" value="remove">
                      {t(type === "listing" ? "removeListing" : "remove")}
                    </Button>
                  )}
                  <Button type="submit" name="decision" value="dismiss" variant="secondary">
                    {t("dismiss")}
                  </Button>
                </form>
              ) : (
                <p className="border-t border-line pt-3 text-sm font-medium text-muted">{t(r.status === "removed" ? "statusRemoved" : "statusDismissed")}</p>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
}
