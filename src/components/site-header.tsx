import { getTranslations } from "next-intl/server";
import { brand } from "@config/brand";
import { LanguageSwitcher } from "@/components/language-switcher";
import { NotificationBell } from "@/components/notification-bell";
import { Button, buttonClass } from "@/components/ui";
import { signOutAction } from "@/app/[locale]/(auth)/actions";
import { SignOutForm } from "@/components/sign-out-form";
import { Link } from "@/i18n/navigation";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const t = await getTranslations("common");

  let signedIn = false;
  if (getSupabaseEnv()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    signedIn = Boolean(data.user);
  }

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
        <Link href={signedIn ? "/home" : "/"} className="text-lg font-semibold tracking-tight text-brand-900">
          {brand.name}
        </Link>
        <nav aria-label={t("mainNav")} className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher />
          {signedIn ? (
            <>
            <NotificationBell />
            <SignOutForm action={signOutAction}>
              <Button type="submit" variant="ghost">
                {t("signOut")}
              </Button>
            </SignOutForm>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost")}>
                {t("signIn")}
              </Link>
              <Link href="/signup" className={`${buttonClass("primary")} max-sm:hidden`}>
                {t("signUp")}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
