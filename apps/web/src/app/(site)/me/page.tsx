import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  CalendarCheck,
  ChevronRight,
  Heart,
  MessageCircle,
  NotebookPen,
  PackageCheck,
  PenLine,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
} from "lucide-react";
import { getDb, notifications } from "@campus/db";
import { VERIFICATION_LABEL, relativeTime } from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getFavoriteListings, getSellerListings } from "@/lib/listings";
import { getOrdersForUser } from "@/lib/orders";
import { getUserReputation } from "@/lib/reputation";
import { getWallet } from "@/lib/wallet";
import { yuan } from "@/lib/utils";
import { Avatar, Stars } from "@/components/ui/avatar";
import { Badge, VerificationBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "个人主页" };

export default async function MePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const user = (await getCurrentUser())!;
  const [myListings, favorites, orders, recentNotifications, reputation, wallet] = await Promise.all([
    getSellerListings(user.id),
    getFavoriteListings(user.id),
    getOrdersForUser(user.id),
    getDb()
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(5),
    getUserReputation(user.id),
    getWallet(user.id),
  ]);

  const activeCount = myListings.filter((item) => item.status === "active").length;
  const soldCount = orders.filter(o => o.role === "seller" && o.status === "completed").length;
  const draftOrRemoved = myListings.filter((item) => ["draft", "removed"].includes(item.status)).length;
  const buyingOrders = orders.filter((order) => order.role === "buyer");
  const sellingOrders = orders.filter((order) => order.role === "seller");
  const pendingSelling = sellingOrders.filter((order) => ["balance_pending", "pending_seller"].includes(order.status)).length;

  const tasks = orders.filter(order => order.role === "seller"
    ? ["balance_pending","pending_seller","refund_pending"].includes(order.status)
    : ["refund_rejected","frozen","paid"].includes(order.status));
  const stats = [
    {
      label: "在售闲置",
      value: activeCount,
      hint: draftOrRemoved > 0 ? `${draftOrRemoved} 件草稿或已下架` : "都展示在集市里",
      icon: <PackageCheck className="h-5 w-5" />,
      href: "/me/listings",
      tone: "bg-forest-50 text-forest-800",
    },
    {
      label: "成功卖出",
      value: soldCount,
      hint: "成交的闲置",
      icon: <CalendarCheck className="h-5 w-5" />,
      href: "/orders",
      tone: "bg-[#fff2d8] text-[#9b6a17]",
    },
    {
      label: "我的收藏",
      value: favorites.length,
      hint: "看到心动的先收着",
      icon: <Heart className="h-5 w-5" />,
      href: "/me/favorites",
      tone: "bg-coral-soft text-[#b34930]",
    },
    {
      label: "交易订单",
      value: orders.length,
      hint: pendingSelling > 0 ? `有 ${pendingSelling} 个申请待你确认` : "余额直购与面交都在这里",
      icon: <Sparkles className="h-5 w-5" />,
      href: "/orders",
      tone: "bg-sky-soft text-[#265364]",
    },
  ];

  return (
    <div className="space-y-6">
      {welcome === "1" ? (
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-forest-800 px-5 py-5 text-paper sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-display text-lg font-bold">欢迎加入青禾集市，{user.name}！</p>
            <p className="mt-1 text-sm text-forest-50/70">
              下一步先完成校园认证，认证通过后就能发布闲置、发起面交。
            </p>
          </div>
          <ButtonLink href="/me/verify" variant="lime" size="md" className="shrink-0">
            {user.verificationStatus === "verified" ? "查看认证状态" : "去完成校园认证"} <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          {tasks.length > 0 && <section className="surface p-5">
            <h2 className="font-semibold">待我处理 · {tasks.length}</h2>
            {tasks.slice(0,3).map(order => <Link key={order.id} href={`/orders#order-${order.id}`} className="mt-3 flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{order.listingTitle}</span>
              <span className="shrink-0 text-forest-700">{order.status === "refund_pending" ? "处理退款" : order.status === "refund_rejected" ? "查看拒绝原因" : order.role === "buyer" ? "查看交付进度" : "待你确认"} →</span>
            </Link>)}
          </section>}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {stats.map((stat) => (
              <Link
                key={stat.label}
                href={stat.href}
                className="group rounded-3xl border border-forest-900/10 bg-paper p-4 shadow-card transition hover:-translate-y-0.5 hover:border-forest-600/30"
              >
                <div className="flex items-center justify-between">
                  <span className={`grid h-10 w-10 place-items-center rounded-2xl ${stat.tone}`}>{stat.icon}</span>
                  <ChevronRight className="h-4 w-4 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-forest-700" />
                </div>
                <p className="mt-4 font-display text-3xl font-extrabold text-ink">{stat.value}</p>
                <p className="mt-0.5 text-sm font-semibold text-ink-soft">{stat.label}</p>
                <p className="mt-1 text-[11px] leading-4 text-ink-muted">{stat.hint}</p>
              </Link>
            ))}
          </div>

          <section className="surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">最近订单</h2>
                <p className="mt-0.5 text-xs text-ink-muted">余额购买和面交预约的进度都在这里</p>
              </div>
              <Link href="/orders" className="text-xs font-medium text-forest-700 hover:text-forest-900">全部订单 →</Link>
            </div>
            {orders.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-forest-900/15 bg-cream/60 px-4 py-8 text-center">
                <p className="text-sm text-ink-muted">还没有交易订单。去逛逛闲置，或者发布一件自己的物品吧。</p>
                <div className="mt-4 flex justify-center gap-2">
                  <ButtonLink href="/listings" variant="outline" size="sm">逛闲置</ButtonLink>
                  <ButtonLink href="/sell" variant="lime" size="sm">发布闲置</ButtonLink>
                </div>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-forest-900/10">
                {orders.slice(0, 3).map((order) => (
                  <Link key={order.id} href={`/orders#order-${order.id}`} className="group flex items-center gap-3 py-3 first:pt-1 last:pb-0">
                    <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-forest-50">
                      {order.listingImage ? <img src={order.listingImage} alt="" className="h-full w-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink group-hover:text-forest-800">{order.listingTitle}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {order.role === "buyer" ? `卖家 ${order.sellerName}` : `买家 ${order.buyerName}`}
                        <span className="mx-1.5">·</span>
                        {new Date(order.paidAt ?? order.meetupAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} label={order.role === "seller" && ["balance_pending", "pending_seller"].includes(order.status) ? "待你确认" : undefined} />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">最近通知</h2>
                <p className="mt-0.5 text-xs text-ink-muted">面交进展、评价、校园圈互动和系统消息</p>
              </div>
              <Link href="/notifications" className="text-xs font-medium text-forest-700 hover:text-forest-900">查看全部 →</Link>
            </div>
            {recentNotifications.length === 0 ? (
              <p className="mt-5 text-sm text-ink-muted">暂时没有通知。</p>
            ) : (
              <div className="mt-3 divide-y divide-forest-900/10">
                {recentNotifications.map((item) => (
                  <Link key={item.id} href={item.link ?? "/notifications"} className="flex gap-3 py-3 first:pt-1 last:pb-0">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-700">
                      {item.type === "order" ? <CalendarCheck className="h-4 w-4" /> : item.type === "message" ? <MessageCircle className="h-4 w-4" /> : item.type === "review" ? <Star className="h-4 w-4" /> : item.type === "post_like" ? <Heart className="h-4 w-4" /> : item.type === "post_comment" ? <MessageCircle className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                        {!item.readAt ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-coral" /> : null}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{item.body}</p>
                    </div>
                    <span className="shrink-0 text-[10px] text-ink-muted">{relativeTime(item.createdAt)}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="surface p-5">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} src={user.avatarUrl} size="lg" />
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-ink">{user.name}</p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">{user.email}</p>
                <div className="mt-1.5"><VerificationBadge status={user.verificationStatus} compact /></div>
              </div>
            </div>
            {user.bio ? (
              <p className="mt-4 rounded-2xl bg-forest-50/60 px-3.5 py-2.5 text-xs leading-5 text-ink-soft">{user.bio}</p>
            ) : null}
            <div className="mt-4 grid grid-cols-3 divide-x divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-cream/50 py-3 text-center">
              <div>
                <p className="font-display text-lg font-extrabold text-forest-900">{user.creditScore}</p>
                <p className="text-[10px] text-ink-muted">信用分</p>
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-forest-900">{sellingOrders.filter((o) => o.status === "completed").length}</p>
                <p className="text-[10px] text-ink-muted">卖出</p>
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-forest-900">{buyingOrders.filter((o) => o.status === "completed").length}</p>
                <p className="text-[10px] text-ink-muted">买到</p>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-ink-muted">
              {user.school || "青禾大学"} · {user.studentNo ? `学号 ${user.studentNo}` : "尚未填写学号"}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {([
                { key: "seller", label: "卖家信誉", data: reputation.seller },
                { key: "buyer", label: "买家信誉", data: reputation.buyer },
              ] as const).map((item) => (
                <div key={item.key} className="rounded-2xl border border-forest-900/8 bg-cream/50 px-3 py-2.5">
                  <p className="text-[10px] font-medium text-ink-muted">{item.label}</p>
                  {item.data.count > 0 ? (
                    <>
                      <p className="mt-0.5 flex items-baseline gap-1 font-display text-lg font-extrabold text-forest-900">
                        {item.data.rating.toFixed(1)}
                        <span className="text-[10px] font-medium text-ink-muted">/ 5.0</span>
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-1">
                        <Stars value={item.data.rating} />
                        <span className="shrink-0 text-[10px] text-ink-muted">{item.data.count} 条</span>
                      </div>
                    </>
                  ) : (
                    <p className="mt-1.5 text-xs text-ink-muted">暂无评价</p>
                  )}
                </div>
              ))}
            </div>

            <ButtonLink href={`/community/user/${user.id}#reviews`} variant="outline" size="sm" className="mt-3 w-full rounded-full">
              <Star className="h-3.5 w-3.5" /> 查看我的交易评价
            </ButtonLink>
            <ButtonLink href={`/community/user/${user.id}`} variant="outline" size="sm" className="mt-2 w-full rounded-full">
              <NotebookPen className="h-3.5 w-3.5" /> 我的校园圈主页
            </ButtonLink>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(125deg,#123326_0%,#1e523b_60%,#3b7655_100%)] p-5 text-paper shadow-card">
            <div
              className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(214,214,116,0.4),transparent_68%)] blur-2xl"
              aria-hidden
            />
            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-paper/75">
                <Wallet className="h-4 w-4 text-lime" /> 账户余额（演示）
              </div>
              <ButtonLink href="/me/wallet" variant="lime" size="sm" className="h-8 rounded-full px-3 text-xs">
                充值 / 提现 <ArrowUpRight className="h-3.5 w-3.5" />
              </ButtonLink>
            </div>
            <p className="relative mt-3 font-display text-3xl font-extrabold tracking-tight">{yuan(wallet.balanceCents)}</p>
            <p className="relative mt-1.5 text-[11px] leading-5 text-paper/60">
              可直接用于余额购买闲置，确认收货后卖家到账；充值与提现仅作演示。
            </p>
          </div>

          <div className="rounded-3xl border border-forest-900/10 bg-lime-soft/80 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-forest-900">
              <ShieldCheck className="h-4 w-4" /> 校园认证状态
            </div>
            <p className="mt-2 text-xs leading-5 text-forest-900/75">
              {user.verificationStatus === "verified"
                ? "你已完成校园认证，可以发布闲置、余额购买或发起面交，并拥有认证标识。"
                : user.verificationStatus === "pending"
                  ? "认证资料已提交，管理员正在审核。通过后会通过站内通知告诉你。"
                  : user.verificationStatus === "rejected"
                    ? "上次认证未通过，请检查学号信息后重新提交。"
                    : "完成认证后才能发布闲置、余额购买和发起面交，只需填写学校与学号。"}
            </p>
            <ButtonLink href="/me/verify" variant="primary" size="sm" className="mt-4">
              {user.verificationStatus === "verified" ? "查看认证信息" : "前往认证页面"}
              <ArrowRight className="h-3.5 w-3.5" />
            </ButtonLink>
          </div>

          <div className="surface p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <Sparkles className="h-4 w-4 text-forest-600" /> 快捷操作
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ButtonLink href="/sell" variant="soft" size="md" className="justify-start"><Plus className="h-4 w-4" /> 发布闲置</ButtonLink>
              <ButtonLink href="/community/new" variant="soft" size="md" className="justify-start"><PenLine className="h-4 w-4" /> 发布笔记</ButtonLink>
              <ButtonLink href="/messages" variant="soft" size="md" className="justify-start"><MessageCircle className="h-4 w-4" /> 我的消息</ButtonLink>
              <ButtonLink href={`/community/user/${user.id}`} variant="soft" size="md" className="justify-start"><NotebookPen className="h-4 w-4" /> 我的校园圈</ButtonLink>
              <ButtonLink href="/me/listings" variant="soft" size="md" className="justify-start"><PackageCheck className="h-4 w-4" /> 管理闲置</ButtonLink>
              <ButtonLink href="/orders" variant="soft" size="md" className="justify-start"><CalendarCheck className="h-4 w-4" /> 交易订单</ButtonLink>
              <ButtonLink href="/me/wallet" variant="soft" size="md" className="justify-start"><Wallet className="h-4 w-4" /> 我的钱包</ButtonLink>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function OrderStatusBadge({ status, label }: { status: string; label?: string }) {
  const map: Record<string, { text: string; tone: "amber" | "green" | "neutral" | "red" }> = {
    pending_seller: { text: "待确认", tone: "amber" },
    confirmed: { text: "待面交", tone: "green" },
    balance_pending: { text: "待卖家确认", tone: "amber" },
    frozen: { text: "待收货", tone: "green" },
    refund_pending: { text: "退款待处理", tone: "amber" },
    refund_rejected: { text: "退款被拒", tone: "amber" },
    disputed: { text: "客服介入中", tone: "amber" },
    refunded: { text: "已退款", tone: "neutral" },
    paid: { text: "待收货", tone: "green" },
    completed: { text: "已完成", tone: "neutral" },
    cancelled: { text: "已取消", tone: "red" },
    expired: { text: "已超时", tone: "red" },
  };
  const item = map[status] ?? { text: status, tone: "neutral" as const };
  return <Badge tone={item.tone}>{label ?? item.text}</Badge>;
}