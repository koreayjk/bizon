"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { updateProfileAction } from "@/app/[locale]/(app)/company/edit/actions";
import { LogoUploader } from "@/components/logo-uploader";
import { Alert, Button, Card, Chip, Field, Input, Select, Textarea } from "@/components/ui";
import type { CategoryGroup } from "@/lib/categories";
import { FACILITY_TAGS, ROLE_TAGS, SHIPPING_TAGS, SIZE_TIERS, TERMS_TAGS, type SizeTier } from "@/lib/company-options";

export type ProfileInitial = {
  name: string;
  country: string;
  description: string;
  website: string;
  logo: string | null;
  sizeTier: SizeTier;
  categories: string[];
  tags: string[];
  phone: string;
  contactEmail: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
};

const toggle = (list: string[], item: string) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);

export function ProfileForm({
  companyId,
  groups,
  countries,
  maxCategories,
  initial,
}: {
  companyId: string;
  groups: CategoryGroup[];
  countries: { code: string; name: string }[];
  maxCategories: number;
  initial: ProfileInitial;
}) {
  const t = useTranslations("onboarding");
  const tp = useTranslations("profile.edit");
  const tOpt = useTranslations("options");
  const tCommon = useTranslations("common");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  const [v, setV] = useState(initial);
  const set = <K extends keyof ProfileInitial>(key: K, value: ProfileInitial[K]) => setV((x) => ({ ...x, [key]: value }));
  const hasTag = (tag: string) => v.tags.includes(tag);

  return (
    <form action={action} className="space-y-6">
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
      {v.categories.map((id) => (
        <input key={id} type="hidden" name="category" value={id} />
      ))}
      {v.tags.map((tag) => (
        <input key={tag} type="hidden" name="tag" value={tag} />
      ))}
      <input type="hidden" name="sizeTier" value={v.sizeTier} />

      <Card className="space-y-5">
        <h2 className="font-semibold text-brand-900">{t("steps.basics")}</h2>
        <div className="space-y-2">
          <p className="text-sm font-medium text-ink">{tp("logo")}</p>
          <LogoUploader companyId={companyId} name={v.name} path={v.logo} onChange={(p) => set("logo", p)} />
          <p className="text-sm text-muted">{tp("logoHint")}</p>
        </div>
        <Field label={t("basics.name")} htmlFor="p-name">
          <Input id="p-name" name="name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required />
        </Field>
        <Field label={t("basics.country")} htmlFor="p-country">
          <Select id="p-country" name="country" value={v.country} onChange={(e) => set("country", e.target.value)} required>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("basics.description")} hint={tp("publicHint")} optionalLabel={tCommon("optional")} htmlFor="p-desc">
          <Textarea id="p-desc" name="description" rows={5} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
        </Field>
        <Field label={t("basics.website")} optionalLabel={tCommon("optional")} htmlFor="p-web">
          <Input id="p-web" name="website" type="url" inputMode="url" placeholder="https://" value={v.website} onChange={(e) => set("website", e.target.value)} maxLength={300} />
        </Field>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold text-brand-900">{t("steps.industry")}</h2>
        <fieldset className="space-y-3">
          <legend className="font-medium text-ink">{t("industry.rolesTitle")}</legend>
          <div className="flex flex-wrap gap-2">
            {ROLE_TAGS.map((tag) => (
              <Chip key={tag} checked={hasTag(tag)} onChange={() => set("tags", toggle(v.tags, tag))}>
                {tOpt(`role.${tag}`)}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="font-medium text-ink">{t("industry.title")}</legend>
          <p className="text-sm text-muted">{t("industry.selected", { count: v.categories.length, max: maxCategories })}</p>
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.id} className="space-y-2">
                <p className="text-sm font-medium text-brand-700">{g.name}</p>
                <div className="flex flex-wrap gap-2">
                  {g.children.map((c) => (
                    <Chip key={c.id} checked={v.categories.includes(c.id)} disabled={v.categories.length >= maxCategories} onChange={() => set("categories", toggle(v.categories, c.id))}>
                      {c.name}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold text-brand-900">{t("steps.capabilities")}</h2>
        <fieldset className="space-y-3">
          <legend className="font-medium text-ink">{t("capabilities.sizeTitle")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SIZE_TIERS.map((tier) => (
              <label
                key={tier}
                className={`flex min-h-11 cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-600 ${v.sizeTier === tier ? "border-brand-600 bg-brand-50" : "border-line bg-surface hover:bg-brand-50"}`}
              >
                <input type="radio" name="size-ui" checked={v.sizeTier === tier} onChange={() => set("sizeTier", tier)} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block font-medium text-ink">{tOpt(`size.${tier}.name`)}</span>
                  <span className="block text-sm text-muted">{tOpt(`size.${tier}.description`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {(
          [
            ["shippingTitle", "shipping", SHIPPING_TAGS],
            ["facilityTitle", "facility", FACILITY_TAGS],
            ["termsTitle", "terms", TERMS_TAGS],
          ] as const
        ).map(([titleKey, group, tags]) => (
          <fieldset key={group} className="space-y-3">
            <legend className="font-medium text-ink">{t(`capabilities.${titleKey}`)}</legend>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Chip key={tag} checked={hasTag(tag)} onChange={() => set("tags", toggle(v.tags, tag))}>
                  {tOpt(`${group}.${tag}` as Parameters<typeof tOpt>[0])}
                </Chip>
              ))}
            </div>
          </fieldset>
        ))}
      </Card>

      <Card className="space-y-5">
        <h2 className="font-semibold text-brand-900">{t("steps.contact")}</h2>
        <Alert tone="info">{t("contact.privacy")}</Alert>
        <Field label={t("contact.phone")} optionalLabel={tCommon("optional")} htmlFor="p-phone">
          <Input id="p-phone" name="phone" type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} maxLength={40} />
        </Field>
        <Field label={t("contact.email")} optionalLabel={tCommon("optional")} htmlFor="p-email">
          <Input id="p-email" name="contactEmail" type="email" value={v.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} maxLength={254} />
        </Field>
        <Field label={t("contact.address1")} optionalLabel={tCommon("optional")} htmlFor="p-a1">
          <Input id="p-a1" name="addressLine1" value={v.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} maxLength={200} />
        </Field>
        <Field label={t("contact.address2")} optionalLabel={tCommon("optional")} htmlFor="p-a2">
          <Input id="p-a2" name="addressLine2" value={v.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} maxLength={200} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("contact.city")} optionalLabel={tCommon("optional")} htmlFor="p-city">
            <Input id="p-city" name="city" value={v.city} onChange={(e) => set("city", e.target.value)} maxLength={120} />
          </Field>
          <Field label={t("contact.region")} optionalLabel={tCommon("optional")} htmlFor="p-region">
            <Input id="p-region" name="region" value={v.region} onChange={(e) => set("region", e.target.value)} maxLength={120} />
          </Field>
          <Field label={t("contact.postal")} optionalLabel={tCommon("optional")} htmlFor="p-postal">
            <Input id="p-postal" name="postalCode" value={v.postalCode} onChange={(e) => set("postalCode", e.target.value)} maxLength={20} />
          </Field>
        </div>
      </Card>

      <Button type="submit" disabled={pending} className="w-full">
        {tp("save")}
      </Button>
    </form>
  );
}
