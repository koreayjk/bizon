import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { MAX_BADGE } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

/** Bell with the unread count; sits in the header for signed-in people. */
export async function NotificationBell() {
  const t = await getTranslations("notifications");
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("id").is("read_at", null).limit(MAX_BADGE + 1);
  const count = data?.length ?? 0;

  return (
    <Link
      href="/notifications"
      aria-label={count > 0 ? t("bellUnread", { count: count > MAX_BADGE ? `${MAX_BADGE}+` : count }) : t("title")}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-brand-900 hover:bg-brand-50"
    >
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 9a6 6 0 1 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9M10 20a2 2 0 0 0 4 0" />
      </svg>
      {count > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-xs font-semibold leading-5 text-white">
          {count > MAX_BADGE ? `${MAX_BADGE}+` : count}
        </span>
      )}
    </Link>
  );
}
