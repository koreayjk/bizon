import { getLocale, getTranslations } from "next-intl/server";
import { brand } from "@config/brand";
import { legal } from "@config/legal";
import { Alert } from "@/components/ui";
import { Link } from "@/i18n/navigation";

type Section = { title: string; body: string[] };

/** Terms and privacy text live in messages/*.json; {brand}, {operator}, {email} and {law} are filled in here. */
export async function LegalDoc({ doc }: { doc: "terms" | "privacy" }) {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const fill = (s: string) =>
    s
      .replaceAll("{brand}", brand.name)
      .replaceAll("{operator}", legal.operator)
      .replaceAll("{email}", legal.contactEmail)
      .replaceAll("{law}", legal.governingLaw);
  const sections = t.raw(`${doc}.sections`) as Section[];
  const updated = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(legal.updated));

  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <Link href="/" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-brand-900">{t(`${doc}.title`)}</h1>
        <p className="text-sm text-muted">{t("updated", { date: updated })}</p>
      </header>
      {legal.draft && <Alert tone="info">{t("draftBanner")}</Alert>}
      {sections.map((s) => {
        // Keep the written order: runs of "- " lines become one list, everything else is a paragraph.
        const blocks: ({ type: "p"; text: string } | { type: "ul"; items: string[] })[] = [];
        for (const line of s.body) {
          const last = blocks[blocks.length - 1];
          if (line.startsWith("- ")) {
            if (last?.type === "ul") last.items.push(line.slice(2));
            else blocks.push({ type: "ul", items: [line.slice(2)] });
          } else blocks.push({ type: "p", text: line });
        }
        return (
          <section key={s.title} className="space-y-2">
            <h2 className="text-lg font-semibold text-brand-900">{fill(s.title)}</h2>
            {blocks.map((blk, i) =>
              blk.type === "p" ? (
                <p key={i} className="break-words text-ink">
                  {fill(blk.text)}
                </p>
              ) : (
                <ul key={i} className="list-disc space-y-1 pl-5 text-ink">
                  {blk.items.map((li, j) => (
                    <li key={j} className="break-words">
                      {fill(li)}
                    </li>
                  ))}
                </ul>
              ),
            )}
          </section>
        );
      })}
    </article>
  );
}
