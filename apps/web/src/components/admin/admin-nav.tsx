"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  Flag,
  Headphones,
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
  { href: "/admin/refunds", label: "退款介入", icon: Headphones },
  { href: "/admin/reports", label: "举报处理", icon: Flag },
  { href: "/admin/users", label: "用户管理", icon: UsersRound },
  { href: "/admin/taxonomy", label: "分类与治理", icon: FolderKanban },
];

export function AdminNav({ pendingVerifications, openReports, disputes }: { disputes: number; pendingVerifications: number; openReports: number }) {
  const pathname = usePathname();
  return (
    <nav className="grid grid-cols-4 gap-1 md:grid-cols-8 lg:flex lg:flex-col lg:gap-1.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        const badge =
          item.href === "/admin/verifications"
            ? pendingVerifications
            : item.href === "/admin/reports"
              ? openReports
              : item.href === "/admin/refunds" ? disputes : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-medium transition lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3.5 lg:text-sm",
              active
                ? "bg-forest-800 text-paper shadow-sm"
                : "text-forest-50/75 hover:bg-white/[0.07] hover:text-white",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
            {badge > 0 ? (
              <span className="absolute right-0 top-0 grid min-w-4 lg:static lg:ml-auto place-items-center rounded-full bg-[#b54531] px-1 text-[10px] font-bold leading-4 text-white">
                {badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}