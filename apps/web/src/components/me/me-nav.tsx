"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, LayoutGrid, ListChecks, ShieldCheck, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/me", label: "个人概览", icon: LayoutGrid, exact: true },
  { href: "/me/listings", label: "我的闲置", icon: ListChecks },
  { href: "/me/favorites", label: "我的收藏", icon: Heart },
  { href: "/me/wallet", label: "我的钱包", icon: Wallet },
  { href: "/me/verify", label: "校园认证", icon: ShieldCheck },
];

export function MeNav() {
  const pathname = usePathname();
  return (
    <nav className="mt-5 grid grid-cols-5 gap-0.5 rounded-2xl border border-forest-900/10 bg-paper p-1 sm:flex sm:gap-1 sm:p-1.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={item.label}
            className={cn(
              "inline-flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-medium transition sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm",
              active ? "bg-forest-800 text-paper shadow-sm" : "text-ink-soft hover:bg-forest-50",
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="sm:hidden">{item.label.slice(-2)}</span>
            <span className="hidden sm:inline">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}