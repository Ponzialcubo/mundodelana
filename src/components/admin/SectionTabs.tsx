"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sectionOf } from "@/components/admin/admin-nav";
import type { AdminCounts } from "@/components/admin/AdminSidebar";

/** Tabs of the current section, on its list pages (not while editing one thing). */
export function SectionTabs({ counts }: { counts: AdminCounts }) {
  const pathname = usePathname();
  const section = sectionOf(pathname);
  if (!section?.tabs?.some((t) => t.href === pathname)) return null;
  return (
    <div className="border-b border-admin-ink/10 bg-white">
      <nav aria-label={section.label} className="no-bar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 md:px-6">
        {section.tabs.map((t) => {
          const on = t.href === pathname;
          const n = t.badge ? counts[t.badge] : 0;
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`flex min-h-[52px] shrink-0 items-center gap-2 border-b-[3px] px-3 text-[15px] ${on ? "border-pink-deep font-semibold text-admin-ink" : "border-transparent font-medium text-admin-ink-soft hover:text-admin-ink"}`}>
              {t.label}
              {n > 0 && <span className="rounded-full bg-pink px-2 py-0.5 text-[12px] font-semibold leading-none text-admin-ink">{n}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
