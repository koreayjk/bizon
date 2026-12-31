import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ChatThread } from "@/components/chat-thread";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { MESSAGE_SELECT, type ChatMessage } from "@/lib/chat";
import { DEAL_SELECT, type Deal } from "@/lib/quote";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("deals");
  const { supabase, company } = await getAppContext();

  const { data } = await supabase.from("deals").select(DEAL_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound(); // RLS: only the two companies of the deal
  const deal = data as unknown as Deal;
  const other = deal.buyer_company_id === company.id ? deal.seller : deal.buyer;

  const { data: conv } = await supabase.from("conversations").select("id").eq("deal_id", deal.id).maybeSingle();
  if (!conv) notFound();

  // Latest 200, shown oldest first.
  const { data: rows } = await supabase
    .from("messages")
    .select(MESSAGE_SELECT)
    .eq("conversation_id", conv.id)
    .order("id", { ascending: false })
    .limit(200);
  const initial = ((rows ?? []) as unknown as ChatMessage[]).reverse();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href={`/deals/deal/${deal.id}`} className="block text-sm text-brand-600 underline">
        {t("chat.back")}
      </Link>
      <div>
        <h1 className="text-xl font-semibold text-brand-900">
          {other ? <Link href={`/company/${other.id}`} className="hover:underline">{other.name}</Link> : null}
        </h1>
        <p className="line-clamp-1 text-sm text-muted">{deal.rfq?.title}</p>
      </div>
      <ChatThread conversationId={conv.id as string} myCompanyId={company.id} initial={initial} />
    </div>
  );
}
