"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { MAX_IMAGES } from "@/lib/listing";
import { createClient } from "@/lib/supabase/client";
import { productImageUrl } from "@/lib/storage";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;

/** Uploads straight from the browser into `product-images/{companyId}/…` (storage policy: own folder only). */
export function ImageUploader({
  companyId,
  paths,
  onChange,
  max = MAX_IMAGES,
}: {
  companyId: string;
  paths: string[];
  onChange: (paths: string[]) => void;
  max?: number;
}) {
  const t = useTranslations("market.form");
  const te = useTranslations("errors");
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const room = max - paths.length;
    const chosen = Array.from(files).slice(0, Math.max(room, 0));
    if (files.length > room) setError("too_many_images");
    setBusy(true);
    const supabase = createClient();
    const added: string[] = [];
    for (const file of chosen) {
      const ext = TYPES[file.type];
      if (!ext || file.size > MAX_BYTES) {
        setError("upload_failed");
        continue;
      }
      const path = `${companyId}/${crypto.randomUUID()}.${ext}`;
      const { error: err } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type });
      if (err) setError("upload_failed");
      else added.push(path);
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    if (added.length) onChange([...paths, ...added]);
  }

  return (
    <div className="space-y-3">
      {error && <Alert>{te(error as "generic")}</Alert>}
      {paths.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {paths.map((p) => (
            <li key={p} className="relative aspect-square overflow-hidden rounded-lg border border-line bg-brand-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={productImageUrl(p)} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(paths.filter((x) => x !== p))}
                aria-label={t("removePhoto")}
                className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-brand-900/80 text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="sr-only"
        onChange={(e) => upload(e.target.files)}
        aria-label={t("addPhotos")}
        tabIndex={-1}
      />
      <Button type="button" variant="secondary" disabled={busy || paths.length >= max} onClick={() => input.current?.click()}>
        {busy ? t("uploading") : t("addPhotos")}
      </Button>
      {paths.map((p) => (
        <input key={p} type="hidden" name="image" value={p} />
      ))}
    </div>
  );
}
