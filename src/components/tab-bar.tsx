"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const TABS = [
  { key: "home", href: "/home", icon: icon(<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />) },
  { key: "market", href: "/market", icon: icon(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>) },
  { key: "post", href: "/post/new", icon: icon(<path d="M12 5v14M5 12h14" />), primary: true },
  { key: "deals", href: "/deals", icon: icon(<path d="M4 7h16M4 12h16M4 17h10" />) },
  { key: "company", href: "/company", icon: icon(<path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6M9 11h.01M15 11h.01" />) },
] as const;

export function TabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-5xl items-stretch justify-around px-1">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(tab.href.replace(/\/new$/, "") + "/");
          const primary = "primary" in tab && tab.primary;
          return (
            <li key={tab.key} className="min-w-0 flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-center text-xs font-medium transition-colors ${
                  active ? "text-brand-900" : "text-muted hover:text-brand-700"
                }`}
              >
                <span className={primary ? "flex h-9 w-12 items-center justify-center rounded-full bg-brand-600 text-white" : undefined}>
                  {tab.icon}
                </span>
                <span className="max-w-full break-words leading-tight">{t(tab.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
