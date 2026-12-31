import { getLocale, getTranslations } from "next-intl/server";
import { PostForm } from "@/components/post-form";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { isPostKind, POST_KINDS } from "@/lib/feed";

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const t = await getTranslations("post");
  const tf = await getTranslations("feed");
  const locale = await getLocale();
  const { kind } = await searchParams;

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
      .select("id, accepted_at, rfq:rfqs(title)")
      .order("accepted_at", { ascending: false })
      .limit(50);
    const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
    deals = ((data ?? []) as unknown as { id: string; accepted_at: string; rfq: { title: string } | null }[]).map((d) => ({
      id: d.id,
      label: `${d.rfq?.title ?? d.id.slice(0, 8)} · ${date.format(new Date(d.accepted_at))}`,
    }));
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <PostForm kind={kind} deals={deals} />
    </div>
  );
}
