import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { KIND_TONE } from "@/components/listing-card";
import { displayStatus } from "@/components/rfq-card";
import { Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { formatMoney } from "@/lib/money";
import { RFQ_SELECT, type Rfq } from "@/lib/rfq";
import { currentTime } from "@/lib/time";
import { setRfqStatusAction } from "../actions";

export default async function RfqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("deals");
  const tm = await getTranslations("market");
  const { supabase, company, locale } = await getAppContext();
  const now = currentTime();

  const { data } = await supabase.from("rfqs").select(RFQ_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound(); // RLS hides closed requests of other companies
  const r = data as unknown as Rfq;
  const mine = r.buyer_company_id === company.id;
  const status = displayStatus(r, now);
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const fmtDate = (d: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d));
  const country = (c: string) => names.of(c) ?? c;
  const facts = [
    r.quantity ? t("qty", { qty: `${r.quantity.toLocaleString(locale)}${r.unit ? ` ${r.unit}` : ""}` }) : null,
    r.target_unit_price_minor !== null ? t("target", { price: formatMoney(r.target_unit_price_minor, r.currency, locale) }) : null,
    r.needed_by ? t("neededBy", { date: fmtDate(r.needed_by) }) : null,
    r.expires_at && status === "open" ? t("validUntil", { date: fmtDate(r.expires_at) }) : null,
  ].filter(Boolean) as string[];
  const ship = [r.ship_to_city, r.ship_to_country ? country(r.ship_to_country) : null].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/deals" className="text-sm text-brand-600 underline">
        {t("back")}
      </Link>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${KIND_TONE[r.kind]}`}>{tm(`kinds.${r.kind}`)}</span>
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${status === "open" ? "bg-green-100 text-green-800" : "bg-brand-100 text-brand-700"}`}>
            {t(`status.${status}`)}
          </span>
          {r.category && <span className="text-sm text-muted">{locale === "ko" ? r.category.name_ko : r.category.name_en}</span>}
        </div>
        <h1 className="text-2xl font-semibold text-brand-900">{r.title}</h1>
      </div>

      {facts.length > 0 && (
        <Card>
          <ul className="space-y-1.5">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
            {ship && (
              <li>
                {t("shipTo")}: {ship}
              </li>
            )}
          </ul>
        </Card>
      )}

      {r.description && (
        <div className="space-y-1.5">
          <h2 className="font-semibold text-brand-900">{t("detail.details")}</h2>
          <p className="whitespace-pre-wrap break-words">{r.description}</p>
        </div>
      )}

      {r.product && (
        <p className="text-sm text-muted">
          {t("detail.about")}:{" "}
          <Link href={`/market/${r.product.id}`} className="text-brand-600 underline">
            {r.product.title}
          </Link>
        </p>
      )}

      {r.buyer && (
        <Card className="space-y-2">
          <h2 className="text-sm font-medium text-muted">{t("detail.buyer")}</h2>
          <p className="text-lg font-semibold text-brand-900">{r.buyer.name}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted">{country(r.buyer.country_code)}</span>
            <VerificationBadge level={r.buyer.verification_level} />
            <SizeBadge tier={r.buyer.size_tier} />
          </div>
        </Card>
      )}

      {mine && (r.status === "open" || r.status === "closed") && (
        <div className="flex flex-wrap gap-2">
          {r.status === "open" ? (
            <>
              <form action={setRfqStatusAction}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="closed" />
                <Button type="submit" variant="secondary">{t("detail.closeRequest")}</Button>
              </form>
              <form action={setRfqStatusAction}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="cancelled" />
                <Button type="submit" variant="ghost">{t("detail.cancelRequest")}</Button>
              </form>
            </>
          ) : (
            <form action={setRfqStatusAction}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="open" />
              <Button type="submit" variant="secondary">{t("detail.reopen")}</Button>
            </form>
          )}
        </div>
      )}

      <p className="text-sm text-muted">{t("detail.quotesSoon")}</p>
    </div>
  );
}
