import { companyLogoUrl } from "@/lib/storage";

/** Logo image, or the company's first letter on a tinted square when there is none. */
export function CompanyLogo({ path, name, className = "h-16 w-16" }: { path: string | null; name: string; className?: string }) {
  return (
    <div className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-brand-100 text-xl font-semibold text-brand-700`}>
      {path ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={companyLogoUrl(path)} alt="" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden>{name.trim().charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}
