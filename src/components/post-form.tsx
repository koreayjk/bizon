"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { createPostAction } from "@/app/[locale]/(app)/actions";
import { Alert, Button, Field, Select, Textarea } from "@/components/ui";
import { ImageUploader } from "@/components/image-uploader";
import { Link } from "@/i18n/navigation";
import { DEAL_DURATIONS, kindAllowsPhotos, MAX_POST_IMAGES, type PostKind } from "@/lib/feed";

export function PostForm({
  companyId,
  kind,
  deals,
  rfqs,
  initialRfq,
  products,
  initialProduct,
}: {
  companyId: string;
  kind: PostKind;
  deals: { id: string; label: string }[];
  rfqs: { id: string; label: string }[];
  initialRfq?: string;
  products: { id: string; label: string }[];
  initialProduct?: string;
}) {
  const t = useTranslations("post");
  const tf = useTranslations("feed");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(createPostAction, undefined);
  const [photos, setPhotos] = useState<string[]>([]);
  const noDeals = kind === "done" && deals.length === 0;
  const noRfqs = kind === "buy" && rfqs.length === 0;
  const noProducts = (kind === "sell" || kind === "deal") && products.length === 0;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="kind" value={kind} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg font-semibold text-brand-900">{tf(`kinds.${kind}`)}</p>
        <Link href="/post/new" className="text-sm text-brand-600 underline">
          {t("changeKind")}
        </Link>
      </div>

      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}

      {kind === "done" && (
        <Field label={t("dealLabel")} htmlFor="dealId">
          {noDeals ? (
            <Alert tone="info">{t("noDeals")}</Alert>
          ) : (
            <Select id="dealId" name="dealId" defaultValue="" required>
              <option value="" disabled>
                {t("dealPlaceholder")}
              </option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {(kind === "sell" || kind === "deal") && (
        <Field label={t("productLabel")} hint={noProducts ? undefined : t("productHint")} htmlFor="productId">
          {noProducts ? (
            <div className="space-y-2">
              <Alert tone="info">{t("noProducts")}</Alert>
              <Link href="/market/new" className="inline-flex min-h-11 items-center text-brand-600 underline">
                {t("newProduct")}
              </Link>
            </div>
          ) : (
            <Select id="productId" name="productId" defaultValue={initialProduct ?? ""} required>
              <option value="" disabled>
                {t("productPlaceholder")}
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {kind === "buy" && (
        <Field label={t("rfqLabel")} hint={noRfqs ? undefined : t("rfqHint")} htmlFor="rfqId">
          {noRfqs ? (
            <div className="space-y-2">
              <Alert tone="info">{t("noRfqs")}</Alert>
              <Link href="/deals/new" className="inline-flex min-h-11 items-center text-brand-600 underline">
                {t("newRfq")}
              </Link>
            </div>
          ) : (
            <Select id="rfqId" name="rfqId" defaultValue={initialRfq ?? ""} required>
              <option value="" disabled>
                {t("rfqPlaceholder")}
              </option>
              {rfqs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {kind === "deal" && (
        <Field label={t("durationLabel")} htmlFor="duration">
          <Select id="duration" name="duration" defaultValue="h48" required>
            {(Object.keys(DEAL_DURATIONS) as (keyof typeof DEAL_DURATIONS)[]).map((d) => (
              <option key={d} value={d}>
                {t(`durations.${d}`)}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label={t("bodyLabel")} hint={t("contactHint")} htmlFor="body">
        <Textarea
          id="body"
          name="body"
          rows={6}
          maxLength={3000}
          defaultValue={state?.body}
          placeholder={t("bodyPlaceholder")}
          required
        />
      </Field>

      {kindAllowsPhotos(kind) && (
        <Field label={t("photosLabel")} hint={t("photosHint", { max: MAX_POST_IMAGES })}>
          <ImageUploader companyId={companyId} paths={photos} onChange={setPhotos} max={MAX_POST_IMAGES} />
        </Field>
      )}

      <Button type="submit" disabled={pending || noDeals || noRfqs || noProducts} className="w-full">
        {t("submit")}
      </Button>
    </form>
  );
}
