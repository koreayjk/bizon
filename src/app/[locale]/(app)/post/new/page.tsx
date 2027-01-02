import { getLocale, getTranslations } from "next-intl/server";
import { PostForm } from "@/components/post-form";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { isPostKind, POST_KINDS } from "@/lib/feed";
import { currentTime } from "@/lib/time";

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ kind?: string; rfq?: string; product?: string }> }) {
  const t = await getTranslations("post");
  const tf = await getTranslations("feed");
  const locale = await getLocale();
  const { kind, rfq: rfqParam, product: productParam } = await searchParams;
  const { company: me } = await getAppContext();

  if (!isPostKind(kind)) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-2xl font-semibold text-brand-900">{t("chooseKind")}</h1>
        <div className="space-y-3">
          {POST_KINDS.map((k) => (
            <Link key={k} href={`/post/new?kind=${k}`} className="block">
              <Card className="transition-colors hover:bg-brand-50">
                <p className="font-semibold text-brand-900">{tf(`kinds.${k}`)}</p>
                <p className="text-sm text-muted">{t(`kindHints.${k}`)}</p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  let deals: { id: string; label: string }[] = [];
  if (kind === "done") {
    const { supabase } = await getAppContext();
    const { data } = await supabase
      .from("deals")
      .select("id, accepted_at, rfq:rfqs!rfq_id(title)")
      .order("accepted_at", { ascending: false })
      .limit(50);
    const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
    deals = ((data ?? []) as unknown as { id: string; accepted_at: string; rfq: { title: string } | null }[]).map((d) => ({
      id: d.id,
      label: `${d.rfq?.title ?? d.id.slice(0, 8)} · ${date.format(new Date(d.accepted_at))}`,
    }));
  }

  // "Buy" posts are written about one of your open requests that has no post yet.
  let rfqs: { id: string; label: string }[] = [];
  if (kind === "buy") {
    const { supabase, company } = await getAppContext();
    const { data: open } = await supabase
      .from("rfqs")
      .select("id, title, quantity, unit, expires_at")
      .eq("buyer_company_id", company.id)
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(50);
    const ids = (open ?? []).map((r) => r.id as string);
    const { data: posted } = ids.length ? await supabase.from("posts").select("rfq_id").eq("kind", "buy").in("rfq_id", ids) : { data: [] };
    const taken = new Set((posted ?? []).map((p) => p.rfq_id as string));
    rfqs = (open ?? [])
      .filter((r) => !taken.has(r.id as string) && !(r.expires_at && new Date(r.expires_at as string).getTime() <= currentTime()))
      .map((r) => ({
        id: r.id as string,
        label: r.quantity ? `${r.title} · ${(r.quantity as number).toLocaleString(locale)}${r.unit ? ` ${r.unit}` : ""}` : (r.title as string),
      }));
  }

  // "Sell" and special-deal posts are written about one of your published products or services.
  let products: { id: string; label: string }[] = [];
  if (kind === "sell" || kind === "deal") {
    const { supabase, company } = await getAppContext();
    const { data } = await supabase
      .from("products")
      .select("id, title")
      .eq("company_id", company.id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(100);
    products = (data ?? []).map((p) => ({ id: p.id as string, label: p.title as string }));
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <PostForm companyId={me.id} kind={kind} deals={deals} rfqs={rfqs}
        initialRfq={rfqs.some((r) => r.id === rfqParam) ? rfqParam : undefined}
        products={products}
        initialProduct={products.some((p) => p.id === productParam) ? productParam : undefined}
      />
    </div>
  );
}
