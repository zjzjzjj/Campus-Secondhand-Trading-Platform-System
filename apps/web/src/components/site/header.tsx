import Link from "next/link";
import { Bell, Heart, MessageCircle, PackageSearch, Plus, Search, ShieldCheck } from "lucide-react";
import { getCurrentUser, getUnreadCounts } from "@/lib/auth";
import { ButtonLink } from "@/components/ui/button";
import { UserMenu } from "./user-menu";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const unread = user ? await getUnreadCounts(user.id) : { messages: 0, notifications: 0 };

  return (
    <header className="sticky top-0 z-50 border-b border-forest-900/10 bg-cream/85 backdrop-blur-xl">
      <div className="container-page flex h-16 items-center gap-3 lg:gap-5">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="青禾集市首页">
          <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-2xl bg-forest-800 text-lime shadow-soft transition group-hover:-rotate-3">
            <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden>
              <path d="M16 25V12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M16 14c0-5 3.6-8.5 8.5-8.5 0 5-3.2 8.5-8.5 8.5Z" fill="currentColor" />
              <path d="M16 19c0-4-2.8-7-7-7 0 4.2 2.8 7 7 7Z" fill="currentColor" opacity=".72" />
            </svg>
          </span>
          <span className="leading-none">
            <span className="block font-display text-lg font-extrabold tracking-tight text-forest-950">
              青禾集市
            </span>
            <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.22em] text-ink-muted sm:block">
              Campus Circular
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          <Link
            href="/"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-white/70 hover:text-forest-900"
          >
            首页
          </Link>
          <Link
            href="/community"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-white/70 hover:text-forest-900"
          >
            校园圈
          </Link>
          <Link
            href="/listings"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-white/70 hover:text-forest-900"
          >
            逛闲置
          </Link>
          <Link
            href="/sell"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:bg-white/70 hover:text-forest-900"
          >
            发布闲置
          </Link>
        </nav>

        <form action="/listings" className="relative hidden min-w-0 flex-1 md:block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            name="q"
            placeholder="搜教材、耳机、自行车……"
            aria-label="搜索闲置"
            className="h-10 w-full rounded-full border border-forest-900/10 bg-paper/80 pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-forest-500 focus:bg-paper focus:ring-4 focus:ring-forest-500/10"
          />
        </form>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/sell"
            className="hidden items-center gap-1.5 rounded-full bg-forest-800 px-4 py-2 text-sm font-medium text-paper shadow-sm transition hover:bg-forest-700 sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            发布
          </Link>

          <Link
            href="/listings"
            className="grid h-10 w-10 place-items-center rounded-full text-ink-soft transition hover:bg-white/80 hover:text-forest-900 md:hidden"
            aria-label="逛闲置"
          >
            <Search className="h-[19px] w-[19px]" />
          </Link>

          <Link
            href="/messages"
            className="relative grid h-10 w-10 place-items-center rounded-full text-ink-soft transition hover:bg-white/80 hover:text-forest-900"
            aria-label={`消息${unread.messages ? `，${unread.messages} 条未读` : ""}`}
          >
            <MessageCircle className="h-[19px] w-[19px]" />
            {unread.messages > 0 ? (
              <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-coral px-1 text-[10px] font-bold leading-4 text-white">
                {unread.messages > 9 ? "9+" : unread.messages}
              </span>
            ) : null}
          </Link>

          <Link
            href="/notifications"
            className="relative hidden h-10 w-10 place-items-center rounded-full text-ink-soft transition hover:bg-white/80 hover:text-forest-900 sm:grid"
            aria-label={`通知${unread.notifications ? `，${unread.notifications} 条未读` : ""}`}
          >
            <Bell className="h-[19px] w-[19px]" />
            {unread.notifications > 0 ? (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-coral ring-2 ring-cream" />
            ) : null}
          </Link>

          {user ? (
            <UserMenu
              user={{
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                verificationStatus: user.verificationStatus,
                avatarUrl: user.avatarUrl,
              }}
            />
          ) : (
            <div className="flex items-center gap-1.5">
              <ButtonLink href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                登录
              </ButtonLink>
              <ButtonLink href="/register" variant="lime" size="sm">
                加入集市
              </ButtonLink>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-forest-900/10 bg-forest-950 text-forest-50">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime text-forest-950">
              <PackageSearch className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-bold text-white">青禾集市</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-6 text-forest-100/70">
            让每一件闲置，在校园里找到下一位主人。线下当面验货，安心又环保。
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-forest-100/80">
            <ShieldCheck className="h-3.5 w-3.5 text-lime" />
            仅支持线下当面交易，请勿提前转账
          </div>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-forest-200/60">逛集市</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-forest-50/80">
            <li><Link href="/community" className="hover:text-lime">校园圈</Link></li>
            <li><Link href="/listings" className="hover:text-lime">全部闲置</Link></li>
            <li><Link href="/listings?category=books" className="hover:text-lime">教材书籍</Link></li>
            <li><Link href="/listings?category=digital" className="hover:text-lime">数码电子</Link></li>
            <li><Link href="/listings?sort=hot" className="hover:text-lime">热门排行</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-forest-200/60">我的集市</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-forest-50/80">
            <li><Link href="/community/new" className="hover:text-lime">发布笔记</Link></li>
            <li><Link href="/sell" className="hover:text-lime">发布闲置</Link></li>
            <li><Link href="/orders" className="hover:text-lime">面交订单</Link></li>
            <li><Link href="/me/favorites" className="hover:text-lime">我的收藏</Link></li>
            <li><Link href="/me/verify" className="hover:text-lime">校园认证</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-forest-200/60">安心交易</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-forest-50/80">
            <li><Link href="/safety" className="hover:text-lime">交易安全指南</Link></li>
            <li><span>公共区域当面验货</span></li>
            <li><span>交接码确认完成</span></li>
            <li><span>遇到问题随时举报</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-forest-100/50 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 青禾集市 · 课程与作品集演示项目，非真实交易平台</span>
          <span>基于 OneStopShop 思路重构 · MIT License</span>
        </div>
      </div>
    </footer>
  );
}