"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "首页" },
  { href: "/listings", label: "逛闲置" },
  { href: "/community", label: "校园圈" },
];

export function SiteNav() {
  const pathname = usePathname();

  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative whitespace-nowrap px-2 lg:px-3.5 py-2 text-sm font-medium transition-all duration-300",
              active
                ? "font-semibold text-forest-900"
                : "text-ink-soft hover:bg-white/60 hover:text-forest-900",
            )}
          >
            {item.label}
            <span
              className={cn(
                "pointer-events-none absolute inset-x-4 bottom-0.5 h-[2px] rounded-full bg-forest-700 transition-opacity duration-300",
                active ? "opacity-100" : "opacity-0 group-hover:opacity-60",
              )}
              aria-hidden
            />
          </Link>
        );
      })}
    </nav>
  );
}