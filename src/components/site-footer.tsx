import { getTranslations } from "next-intl/server";
import { beta } from "@config/beta";
import { brand } from "@config/brand";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("legal");
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm text-muted">
        <span>{brand.name}</span>
        <nav aria-label={t("footerNav")} className="flex flex-wrap">
          <Link href="/terms" className="inline-flex min-h-11 items-center px-2 underline">
            {t("footerTerms")}
          </Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center px-2 underline">
            {t("footerPrivacy")}
          </Link>
          {beta.feedbackUrl && (
            <a href={beta.feedbackUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 underline">
              {t("footerFeedback")}
            </a>
          )}
        </nav>
      </div>
    </footer>
  );
}
