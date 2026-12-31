import { getTranslations } from "next-intl/server";
import { ListingCard, type Listing } from "@/components/listing-card";
import { buttonClass, Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { LISTING_SELECT } from "@/lib/listing";
import { deleteListingAction, setListingStatusAction } from "../actions";

export default async function MyListingsPage() {
  const t = await getTranslations("market");
  const { supabase, company } = await getAppContext();

  const { data } = await supabase
    .from("products")
    .select(LISTING_SELECT)
    .eq("company_id", company.id)
    .order("created_at", { ascending: false });
  const listings = (data ?? []) as unknown as Listing[];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">{t("mine")}</h1>
        <Link href="/market/new" className={buttonClass("primary")}>
          {t("newListing")}
        </Link>
      </div>

      {listings.length === 0 ? (
        <Card className="text-center text-muted">{t("noneMine")}</Card>
      ) : (
        <div className="space-y-5">
          {listings.map((l) => (
            <div key={l.id} className="space-y-2">
              <p className="text-xs font-medium text-muted">{t(`status.${l.status}`)}</p>
              <ListingCard listing={l} />
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/market/${l.id}/edit`} className={buttonClass("secondary")}>
                  {t("edit")}
                </Link>
                {(["published", "draft", "archived"] as const)
                  .filter((s) => s !== l.status)
                  .map((s) => (
                    <form key={s} action={setListingStatusAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="status" value={s} />
                      <Button type="submit" variant="ghost">
                        {s === "published" ? t("publish") : s === "draft" ? t("unpublish") : t("archive")}
                      </Button>
                    </form>
                  ))}
                <details className="text-sm">
                  <summary className="min-h-11 cursor-pointer py-2.5 text-muted underline">{t("delete")}</summary>
                  <form action={deleteListingAction} className="flex items-center gap-3 pt-1">
                    <input type="hidden" name="id" value={l.id} />
                    <span className="text-muted">{t("deleteConfirm")}</span>
                    <Button type="submit" variant="secondary">
                      {t("deleteYes")}
                    </Button>
                  </form>
                </details>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
