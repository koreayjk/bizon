import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/report-form";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { isReportTarget } from "@/lib/reports";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clip = (s: string) => (s.length > 160 ? `${s.slice(0, 160)}…` : s);

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ type?: string; id?: string }> }) {
  const { type, id } = await searchParams;
  if (!isReportTarget(type) || !id || !UUID.test(id)) notFound();
  const t = await getTranslations("report");
  const { supabase, company } = await getAppContext();

  // What is being reported, shown back to the reporter; the owner decides whether "also block" is offered.
  let preview: string | null = null;
  let ownerId: string | null = null;
  let ownerName: string | null = null;
  if (type === "post" || type === "comment" || type === "listing") {
    const table = type === "post" ? "posts" : type === "comment" ? "post_comments" : "products";
    const column = type === "post" ? "body" : type === "comment" ? "body" : "title";
    const { data } = await supabase.from(table).select(`${column}, company_id, company:companies!company_id(id, name)`).eq("id", id).maybeSingle();
    const row = data as unknown as Record<string, unknown> | null;
    if (!row) notFound();
    preview = clip(String(row[column] ?? ""));
    const owner = row.company as { id: string; name: string } | null;
    ownerId = owner?.id ?? null;
    ownerName = owner?.name ?? null;
  } else {
    const { data } = await supabase.from("companies").select("id, name").eq("id", id).maybeSingle();
    if (!data) notFound();
    ownerId = data.id as string;
    ownerName = data.name as string;
    preview = ownerName;
  }
  if (ownerId === company.id) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/home" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <p className="text-muted">{t("intro")}</p>
      <Card className="space-y-1">
        <p className="text-sm font-medium text-muted">{t("reporting", { kind: t(`targets.${type}`) })}</p>
        <p className="whitespace-pre-wrap break-words text-ink">{preview}</p>
        {ownerName && type !== "company" && <p className="text-sm text-muted">{ownerName}</p>}
      </Card>
      <ReportForm type={type} id={id} ownerName={ownerName} />
    </div>
  );
}
