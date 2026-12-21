"use client";

import { usePathname } from "next/navigation";
import { BrandMark, Wordmark } from "./BrandMark";

const LINKS: { href: string; label: string }[] = [
  { href: "/app", label: "Library" },
  { href: "/how-to-export", label: "How to export" },
  { href: "/privacy", label: "Privacy" },
];

export function SiteNav() {
  const rawPathname = usePathname();
  const pathname = rawPathname.replace(/\/+$/, "") || "/";

  return (
    <header className="site-masthead">
      <nav
        aria-label="Main"
        className="wrap flex h-[72px] items-center justify-between gap-4"
      >
        <a href="/" className="flex items-center gap-2.5" aria-label="Whatstat home">
          <BrandMark className="h-8 w-8" />
          <Wordmark />
        </a>

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-2 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-acid text-deep"
                    : "text-ink/85 hover:bg-ink/10 hover:text-ink"
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <details className="group relative md:hidden">
            <summary
              aria-label="Menu"
              className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full text-ink shadow-[inset_0_0_0_1px_var(--color-rule-strong)] transition-colors hover:bg-ink/10 [&::-webkit-details-marker]:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 group-open:hidden"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="hidden h-5 w-5 group-open:block"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </summary>
            <div className="well absolute right-0 z-[var(--z-dropdown)] mt-2 w-52 p-2">
              {LINKS.map((link) => {
                const active = pathname === link.href;
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-xl px-3 py-2.5 text-[0.9375rem] font-semibold ${
                      active ? "bg-acid text-deep" : "text-ink hover:bg-ink/10"
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </div>
          </details>
          <a href="/app" className="btn btn-primary btn-sm hidden sm:inline-flex">
            Make my Wrapped
          </a>
        </div>
      </nav>
    </header>
  );
}
