"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, buttonClass, Card } from "@/components/ui";
import { sendClientError } from "@/components/error-reporter";
import { Link } from "@/i18n/navigation";

/** Shown when a page fails to render. The error is reported, the person gets a way forward. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPage");
  useEffect(() => {
    sendClientError(error.message, error.stack);
  }, [error]);

  return (
    <Card className="mx-auto max-w-md space-y-4 text-center" role="alert">
      <h1 className="text-xl font-semibold text-brand-900">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      {error.digest && <p className="text-xs text-muted">{t("code", { code: error.digest })}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={reset}>
          {t("retry")}
        </Button>
        <Link href="/" className={buttonClass("secondary")}>
          {t("home")}
        </Link>
      </div>
    </Card>
  );
}
