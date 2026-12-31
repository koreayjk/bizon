"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { CompanyLogo } from "@/components/company-logo";
import { Alert, Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_BYTES = 2 * 1024 * 1024;

/** One logo, uploaded from the browser into `company-logos/{companyId}/…` (storage policy: own folder only). */
export function LogoUploader({
  companyId,
  name,
  path,
  onChange,
}: {
  companyId: string;
  name: string;
  path: string | null;
  onChange: (path: string | null) => void;
}) {
  const t = useTranslations("profile.edit");
  const te = useTranslations("errors");
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const ext = TYPES[file.type];
    if (!ext || file.size > MAX_BYTES) {
      setError("upload_failed");
      return;
    }
    setBusy(true);
    const filePath = `${companyId}/logo-${crypto.randomUUID()}.${ext}`;
    const { error: err } = await createClient().storage.from("company-logos").upload(filePath, file, { contentType: file.type });
    setBusy(false);
    if (input.current) input.current.value = "";
    if (err) setError("upload_failed");
    else onChange(filePath);
  }

  return (
    <div className="space-y-3">
      {error && <Alert>{te(error as "generic")}</Alert>}
      <div className="flex items-center gap-4">
        <CompanyLogo path={path} name={name || "?"} className="h-20 w-20" />
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label={t("logoChoose")} onChange={(e) => upload(e.target.files?.[0])} />
          <Button type="button" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? t("uploading") : path ? t("logoChange") : t("logoChoose")}
          </Button>
          {path && (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => onChange(null)}>
              {t("logoRemove")}
            </Button>
          )}
        </div>
      </div>
      <input type="hidden" name="logo" value={path ?? ""} />
    </div>
  );
}
