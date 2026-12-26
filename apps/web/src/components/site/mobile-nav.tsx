"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Home, MessageCircle, Plus, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileNav({
  isLoggedIn,
  unreadMessages,
}: {
  isLoggedIn: boolean;
  unreadMessages: number;
}) {
  const pathname = usePathname();
  const meHref = isLoggedIn ? "/me" : "/login";
  const inCommunity = pathname === "/community" || pathname.startsWith("/community/");
  const publishHref = inCommunity ? "/community/new" : "/sell";
  const publishLabel = inCommunity ? "发布笔记" : "发布闲置";
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav className="mobile-nav-shell safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-forest-900/10 bg-paper shadow-[0_-12px_30px_-24px_rgba(21,36,29,0.45)] md:hidden">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        <NavItem href="/" label="首页" active={isActive("/")} icon={<Home className="h-5 w-5" />} />
        <NavItem
          href="/community"
          label="校园圈"
          active={isActive("/community")}
          icon={<Compass className="h-5 w-5" />}
        />
        <div className="flex justify-center">
          <Link
            href={publishHref}
            className="btn-shine -mt-6 grid h-12 w-12 place-items-center rounded-2xl border-4 border-cream bg-[#236550] text-white shadow-sm ring-1 ring-white/70 transition duration-300 hover:scale-105 active:scale-95"
            aria-label={publishLabel}
          >
            <Plus className="h-6 w-6" strokeWidth={2.4} />
          </Link>
        </div>
        <NavItem
          href="/messages"
          label="消息"
          active={isActive("/messages")}
          badge={unreadMessages}
          icon={<MessageCircle className="h-5 w-5" />}
        />
        <NavItem href={meHref} label="我的" active={isActive("/me")} icon={<UserRound className="h-5 w-5" />} />
      </div>
    </nav>
  );
}

function NavItem({
  href,
  label,
  icon,
  active,
  badge,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-medium transition",
        active ? "font-semibold text-forest-950" : "text-ink-muted",
      )}
    >
      <span
        className={cn(
          "relative grid h-7 w-9 place-items-center rounded-full transition-all duration-300",
          active && "bg-forest-100 ring-1 ring-forest-900/5",
        )}
      >
        {icon}
        {active ? (
          <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-forest-600" aria-hidden />
        ) : null}
        {badge && badge > 0 ? (
          <span className="absolute right-0 top-0 grid min-w-4 place-items-center rounded-full bg-coral px-1 text-[9px] font-bold leading-4 text-white">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      {label}
    </Link>
  );
}