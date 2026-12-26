"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Heart, LayoutDashboard, ListChecks, LogOut, NotebookPen, PenLine, ShieldCheck, ShoppingBag, UserRound, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { VerificationBadge } from "@/components/ui/badge";

export function UserMenu({
  user,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    verificationStatus: string;
    avatarUrl: string | null;
  };
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !ref.current?.querySelector("[role=menu]")) return;
      setOpen(false);
      ref.current.querySelector("button")?.focus();
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("已退出登录");
      setOpen(false);
      router.push("/");
      router.refresh();
    } catch {
      toast.error("退出失败，请重试");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-paper py-1 pl-1 pr-2 transition hover:border-forest-700/30 hover:shadow-soft"
        aria-expanded={open}
        aria-label="账户菜单"
        aria-haspopup="menu"
      >
        <Avatar name={user.name} src={user.avatarUrl} size="sm" />
        <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
      </button>
      {open ? (
        <div
          className="absolute right-0 top-12 z-50 max-h-[calc(100dvh-10rem)] w-64 overflow-y-auto rounded-2xl border border-forest-900/10 bg-paper p-2 shadow-lift"
          role="menu"
        >
          <div className="rounded-xl bg-forest-50/70 px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <Avatar name={user.name} src={user.avatarUrl} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-ink-muted">{user.email}</p>
              </div>
            </div>
            <div className="mt-2">
              <VerificationBadge status={user.verificationStatus} />
            </div>
          </div>
          <div className="mt-1.5 space-y-0.5 text-sm">
            <MenuLink href="/me" icon={<UserRound className="h-4 w-4" />} onClick={() => setOpen(false)}>
              个人中心
            </MenuLink>
            <MenuLink href="/orders" icon={<ShoppingBag className="h-4 w-4" />} onClick={() => setOpen(false)}>
              交易订单
            </MenuLink>
            <MenuLink href="/me/wallet" icon={<Wallet className="h-4 w-4" />} onClick={() => setOpen(false)}>
              我的钱包
            </MenuLink>
            <MenuLink href={`/community/user/${user.id}`} icon={<NotebookPen className="h-4 w-4" />} onClick={() => setOpen(false)}>
              我的校园圈
            </MenuLink>
            <MenuLink href="/community/new" icon={<PenLine className="h-4 w-4" />} onClick={() => setOpen(false)}>
              发布笔记
            </MenuLink>
            <MenuLink href="/me/listings" icon={<ListChecks className="h-4 w-4" />} onClick={() => setOpen(false)}>
              我发布的闲置
            </MenuLink>
            <MenuLink href="/me/favorites" icon={<Heart className="h-4 w-4" />} onClick={() => setOpen(false)}>
              我的收藏
            </MenuLink>
            <MenuLink href="/me/verify" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => setOpen(false)}>
              校园认证
            </MenuLink>
            {user.role === "admin" ? (
              <MenuLink href="/admin" icon={<LayoutDashboard className="h-4 w-4" />} onClick={() => setOpen(false)}>
                管理后台
              </MenuLink>
            ) : null}
          </div>
          <div className="my-1.5 h-px bg-forest-900/10" />
          <button
            type="button"
            onClick={logout}
            disabled={busy}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink-soft transition hover:bg-coral-soft hover:text-[#a13820]"
          >
            <LogOut className="h-4 w-4" />
            {busy ? "正在退出…" : "退出登录"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-ink-soft transition hover:bg-forest-50 hover:text-forest-900"
      role="menuitem"
    >
      {icon}
      {children}
    </Link>
  );
}
