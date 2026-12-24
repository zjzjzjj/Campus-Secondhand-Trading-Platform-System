"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  Flag,
  FolderKanban,
  LayoutDashboard,
  NotebookPen,
  PackageSearch,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin", label: "数据概览", icon: LayoutDashboard, exact: true },
  { href: "/admin/verifications", label: "认证审核", icon: ClipboardCheck },
  { href: "/admin/listings", label: "商品管理", icon: PackageSearch },
  { href: "/admin/community", label: "校园圈管理", icon: NotebookPen },
  { href: "/admin/reports", label: "举报处理", icon: Flag },
  { href: "/admin/users", label: "用户管理", icon: UsersRound },
  { href: "/admin/taxonomy", label: "分类与治理", icon: FolderKanban },
];

export function AdminNav({ pendingVerifications, openReports }: { pendingVerifications: number; openReports: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col lg:gap-1.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        const badge =
          item.href === "/admin/verifications"
            ? pendingVerifications
            : item.href === "/admin/reports"
              ? openReports
              : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
              active
                ? "bg-forest-800 text-paper shadow-sm"
                : "text-forest-50/75 hover:bg-white/[0.07] hover:text-white",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
            {badge > 0 ? (
              <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-coral px-1.5 text-[10px] font-bold leading-5 text-white">
                {badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}