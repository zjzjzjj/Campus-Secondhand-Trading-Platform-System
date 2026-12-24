"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "首页" },
  { href: "/community", label: "校园圈" },
  { href: "/listings", label: "逛闲置" },
  { href: "/sell", label: "发布闲置" },
];

export function SiteNav() {
  const pathname = usePathname();

  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label="主导航">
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
              "group relative rounded-full px-3.5 py-2 text-sm font-medium transition-all duration-300",
              active
                ? "bg-white/85 text-forest-950 shadow-[0_8px_22px_-16px_rgba(21,36,29,0.55)] ring-1 ring-forest-900/[0.07]"
                : "text-ink-soft hover:bg-white/60 hover:text-forest-900",
            )}
          >
            {item.label}
            <span
              className={cn(
                "pointer-events-none absolute inset-x-4 bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-transparent via-forest-600 to-transparent transition-opacity duration-300",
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