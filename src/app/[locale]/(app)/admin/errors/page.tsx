import { getTranslations } from "next-intl/server";
import { Alert, Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin";
import { currentTime, relativeTime } from "@/lib/time";
import { resolveErrorAction } from "./actions";

type Row = {
  id: string;
  source: "server" | "client";
  message: string;
  stack: string | null;
  path: string | null;
  occurrences: number;
  first_seen: string;
  last_seen: string;
  resolved_at: string | null;
};

export default async function AdminErrorsPage({ searchParams }: { searchParams: Promise<{ tab?: string; done?: string }> }) {
  const { tab, done } = await searchParams;
  const resolved = tab === "resolved";
  const t = await getTranslations("admin.errors");
  const { supabase, locale } = await requireAdmin();
  const now = currentTime();

  const query = supabase.from("error_logs").select("id, source, message, stack, path, occurrences, first_seen, last_seen, resolved_at");
  const { data } = resolved
    ? await query.not("resolved_at", "is", null).order("resolved_at", { ascending: false }).limit(50)
    : await query.is("resolved_at", null).order("last_seen", { ascending: false }).limit(100);
  const rows = (data ?? []) as unknown as Row[];
  const when = (iso: string) => relativeTime(new Date(iso), locale, now);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/company" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <p className="text-sm text-muted">{t("intro")}</p>
      {(done === "resolved" || done === "reopened") && <Alert tone="info">{t(done === "resolved" ? "doneResolved" : "doneReopened")}</Alert>}
      {done === "failed" && <Alert>{t("failed")}</Alert>}

      <nav aria-label={t("title")} className="flex gap-2">
        {(["open", "resolved"] as const).map((k) => {
          const active = (k === "resolved") === resolved;
          return (
            <Link
              key={k}
              href={k === "resolved" ? "/admin/errors?tab=resolved" : "/admin/errors"}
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
        rows.map((r) => (
          <Card key={r.id} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${r.source === "server" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                {t(r.source === "server" ? "server" : "client")}
              </span>
              <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-medium text-brand-700">{t("times", { n: r.occurrences })}</span>
              <span className="text-xs text-muted">{t("lastSeen", { when: when(r.last_seen) })}</span>
            </div>
            <p className="break-words font-medium text-ink">{r.message}</p>
            {r.path && <p className="break-all text-sm text-muted">{r.path}</p>}
            <p className="text-xs text-muted">{t("firstSeen", { when: when(r.first_seen) })}</p>
            {r.stack && (
              <details className="text-sm">
                <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">{t("stack")}</summary>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-brand-50 p-3 text-xs">{r.stack}</pre>
              </details>
            )}
            <form action={resolveErrorAction} className="border-t border-line pt-3">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="resolved" value={r.resolved_at ? "0" : "1"} />
              <Button type="submit" variant="secondary">
                {t(r.resolved_at ? "reopen" : "resolve")}
              </Button>
            </form>
          </Card>
        ))
      )}
    </div>
  );
}
