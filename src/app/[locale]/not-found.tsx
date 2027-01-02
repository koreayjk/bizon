import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("common");
  return (
    <div className="space-y-4 py-16 text-center">
      <p aria-hidden="true" className="text-5xl font-semibold text-muted">
        404
      </p>
      <h1 className="text-xl font-semibold text-brand-900">{t("notFoundTitle")}</h1>
      <p className="text-muted">{t("notFoundText")}</p>
      <Link href="/" className={buttonClass("secondary")}>
        {t("home")}
      </Link>
    </div>
  );
}
