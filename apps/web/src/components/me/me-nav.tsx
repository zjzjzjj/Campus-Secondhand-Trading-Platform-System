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
    <nav className="mt-5 flex gap-1 overflow-x-auto rounded-2xl border border-forest-900/10 bg-paper/80 p-1.5 no-scrollbar">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition",
              active ? "bg-forest-800 text-paper shadow-sm" : "text-ink-soft hover:bg-forest-50",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}