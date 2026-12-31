import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui";

export default async function Page() {
  const t = await getTranslations("market");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <Card className="text-muted">{t("soon")}</Card>
    </div>
  );
}
