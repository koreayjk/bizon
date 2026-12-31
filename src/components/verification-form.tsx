"use client";

import { useTranslations } from "next-intl";
import { useActionState, useRef, useState } from "react";
import { applyVerificationAction } from "@/app/[locale]/(app)/company/verification/actions";
import { Alert, Button, Field, Textarea } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { DOC_MAX_BYTES, DOC_TYPES } from "@/lib/verification";

type Doc = { name: string; path: string };

export function VerificationForm({ companyId, level, maxDocs }: { companyId: string; level: "business_verified" | "advanced_verified"; maxDocs: number }) {
  const t = useTranslations("verification.form");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(applyVerificationAction, undefined);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setBusy(true);
    const supabase = createClient();
    const added: Doc[] = [];
    for (const file of Array.from(files)) {
      if (docs.length + added.length >= maxDocs) {
        setUploadError("too_many_documents");
        break;
      }
      const ext = DOC_TYPES[file.type];
      if (!ext || file.size > DOC_MAX_BYTES) {
        setUploadError("upload_failed");
        continue;
      }
      const path = `${companyId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("verification-docs").upload(path, file, { contentType: file.type });
      if (error) setUploadError("upload_failed");
      else added.push({ name: file.name, path });
    }
    setDocs((d) => [...d, ...added]);
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  const error = state?.error ?? uploadError;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="level" value={level} />
      {docs.map((d) => (
        <input key={d.path} type="hidden" name="doc" value={d.path} />
      ))}
      {error && <Alert>{te(error as "generic")}</Alert>}

      <div className="space-y-2">
        <p className="font-medium text-ink">{t("documents")}</p>
        <p className="text-sm text-muted">{t("documentsHint", { max: maxDocs })}</p>
        {docs.length > 0 && (
          <ul className="space-y-2">
            {docs.map((d) => (
              <li key={d.path} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2">
                <span className="min-w-0 truncate text-sm">{d.name}</span>
                <Button type="button" variant="ghost" onClick={() => setDocs((x) => x.filter((y) => y.path !== d.path))}>
                  {t("remove")}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <input ref={input} type="file" multiple accept="application/pdf,image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-label={t("choose")} onChange={(e) => upload(e.target.files)} />
        <Button type="button" variant="secondary" disabled={busy || docs.length >= maxDocs} onClick={() => input.current?.click()}>
          {busy ? t("uploading") : t("choose")}
        </Button>
      </div>

      <Field label={t("note")} hint={t("noteHint")} optionalLabel={t("optional")} htmlFor="verification-note">
        <Textarea id="verification-note" name="note" rows={4} maxLength={2000} defaultValue={state?.note ?? ""} />
      </Field>

      <Button type="submit" disabled={pending || busy || docs.length === 0} className="w-full">
        {t("submit")}
      </Button>
    </form>
  );
}
