import { getLocale, getTranslations } from "next-intl/server";
import { Button, Card } from "@/components/ui";
import { getAppContext } from "@/lib/app-context";
import type { NotificationRow } from "@/lib/notifications";
import { currentTime, relativeTime } from "@/lib/time";
import { markAllReadAction, openNotificationAction } from "./actions";

export default async function NotificationsPage() {
  const t = await getTranslations("notifications");
  const locale = await getLocale();
  const { supabase } = await getAppContext();
  const now = currentTime();

  const { data } = await supabase
    .from("notifications")
    .select("id, type, payload, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const items = (data ?? []) as unknown as NotificationRow[];
  const unread = items.filter((n) => !n.read_at).length;

  const text = (n: NotificationRow) => {
    switch (n.type) {
      case "verification_reviewed":
        return t(n.payload?.approved ? "types.verification_approved" : "types.verification_rejected");
      case "quote_received":
      case "quote_accepted":
      case "quote_rejected":
      case "message_received":
      case "deal_completed":
      case "deal_cancelled":
      case "review_received":
      case "verification_submitted":
        return t(`types.${n.type}`);
      default:
        return t("types.other");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
        {unread > 0 && (
          <form action={markAllReadAction}>
            <Button type="submit" variant="secondary">
              {t("markAll")}
            </Button>
          </form>
        )}
      </div>

      {items.length === 0 ? (
        <Card className="text-center text-muted">{t("empty")}</Card>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <form action={openNotificationAction}>
                <input type="hidden" name="id" value={n.id} />
                <button
                  type="submit"
                  className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors hover:bg-brand-50 ${n.read_at ? "border-line bg-surface" : "border-brand-200 bg-brand-50"}`}
                >
                  <span aria-hidden className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand-600"}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block ${n.read_at ? "text-ink" : "font-semibold text-brand-900"}`}>{text(n)}</span>
                    <span className="block text-sm text-muted">{relativeTime(new Date(n.created_at), locale, now)}</span>
                  </span>
                  {!n.read_at && <span className="sr-only">{t("unread")}</span>}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
