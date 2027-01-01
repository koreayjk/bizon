"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { brand } from "@config/brand";
import { Button, Card } from "@/components/ui";
import { dismiss, getMode, getServerMode, install, startInstallCapture, subscribe } from "@/lib/install-prompt";

/** Renders nothing. Mounted in the root layout so the browser's one-time install event is never missed. */
export function InstallCapture() {
  useEffect(() => startInstallCapture(), []);
  return null;
}

/** "Add to home screen" card for the feed: a button where the browser can install, steps on iPhone, a tip in in-app browsers. */
export function InstallHint() {
  const t = useTranslations("install");
  const mode = useSyncExternalStore(subscribe, getMode, getServerMode);
  if (mode === "none") return null;

  return (
    <Card className="space-y-3" role="region" aria-label={t("title", { brand: brand.name })}>
      <div className="space-y-1">
        <h2 className="font-semibold text-brand-900">{t("title", { brand: brand.name })}</h2>
        <p className="text-sm text-muted">
          {mode === "prompt" && t("promptBody")}
          {mode === "ios" && t("iosBody")}
          {mode === "inapp" && t("inappBody")}
        </p>
      </div>
      <div className="flex gap-2">
        {mode === "prompt" && (
          <Button type="button" onClick={() => void install()}>
            {t("install")}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={dismiss}>
          {t("dismiss")}
        </Button>
      </div>
    </Card>
  );
}
