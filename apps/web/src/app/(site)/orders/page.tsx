import { BALANCE_OPEN } from "@campus/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Store, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getOrdersForUser, type OrderListDTO } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { OrderCard } from "@/components/orders/order-card";

export const metadata: Metadata = { title: "交易订单" };

const stages = [
  { key: "confirm", label: "待卖家确认", states: ["balance_pending", "pending_seller"] },
  { key: "meetup", label: "待面交", states: ["confirmed"] },
  { key: "receive", label: "待收货", states: ["frozen", "paid"] },
  { key: "refund", label: "退款处理中", states: ["refund_pending", "refund_rejected", "disputed"] },
  { key: "refunded", label: "已退款", states: ["refunded"] },
  { key: "done", label: "已完成", states: ["completed"] },
];

type Filters = { tab?: string; funds?: string; stage?: string };

function matchesFunds(order: OrderListDTO) {
  return order.paymentMode === "balance" && BALANCE_OPEN.some(s => s !== "paid" && s === order.status);
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const user = await requireUser("/orders");
  const params = await searchParams;
  const pending = params.funds === "pending";
  const tab = params.tab === "buying" || params.tab === "selling" ? params.tab : "all";
  const stage = stages.find(s => s.key === params.stage);
  const orders = await getOrdersForUser(user.id);
  const scope = pending ? orders.filter(matchesFunds) : orders;
  const categories = [
    { key: "all", label: "全部订单", items: scope },
    { key: "buying", label: "我买到的", items: scope.filter(order => order.role === "buyer") },
    { key: "selling", label: "我卖出的", items: scope.filter(order => order.role === "seller") },
  ];
  const current = categories.find(item => item.key === tab)!;
  const filtered = stage ? current.items.filter(order => stage.states.includes(order.status)) : current.items;
  function href(role: string, key?: string) {
    const query = new URLSearchParams();
    if (role !== "all") query.set("tab", role);
    if (pending) query.set("funds", "pending");
    if (key) query.set("stage", key);
    return query.size ? "/orders?" + query : "/orders";
  }

  return (
    <div className="container-page pt-5 sm:pt-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">交易订单</h1>
        <Link href="/me/wallet" className="inline-flex items-center gap-2 rounded-xl bg-forest-50 px-3 py-2 text-sm font-medium text-forest-800">
          <Wallet size={17} />我的钱包
        </Link>
      </div>
      <nav className="mt-4 flex gap-5 border-b border-forest-900/10 sm:gap-8" aria-label="交易角色">
        {categories.map(item => (
          <Link key={item.key} href={href(item.key, stage?.key)} aria-current={item.key === tab ? "page" : undefined}
            className={cn("flex items-center gap-1 border-b-2 py-3 text-xs sm:text-sm",
              tab === item.key ? "border-forest-800 font-bold text-forest-800" : "border-transparent text-ink-muted hover:text-forest-800")}>
            {item.label} <span className="text-xs tabular-nums">{item.items.length}</span>
          </Link>
        ))}
      </nav>

      {pending && <div className="mt-3 flex items-center gap-4 text-sm text-forest-800">
        未结算的余额订单 · {current.items.length} 笔
        <Link className="underline" href={tab === "all" ? "/orders" : "/orders?tab=" + tab}>清除筛选</Link>
      </div>}
      <nav aria-label="订单进度" className="mt-3 flex flex-wrap gap-1.5">
        {stages.map(item => {
          const count = current.items.filter(order => item.states.includes(order.status)).length;
          const selected = stage === item;
          if (!count && !selected) return null;
          return <Link key={item.key} href={href(tab, selected ? undefined : item.key)}
            aria-current={selected ? "true" : undefined}
            className={cn("inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-xs font-medium",
              selected ? "bg-forest-800 text-white" : "bg-forest-50 text-forest-800 hover:bg-forest-100")}>
            {item.label} {count}{selected && <span aria-label="取消筛选">×</span>}
          </Link>;
        })}
      </nav>
      {filtered.length === 0 && (pending || stage) ? (
        <div className="mt-6 rounded-2xl bg-forest-50 p-8 text-center text-sm text-ink-soft">
          当前筛选下没有订单。<Link href="/orders" className="underline">查看全部订单</Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface mt-5 flex flex-col items-center px-6 py-16 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-600">
            <CalendarCheck className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-ink">还没有交易订单</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
            在商品详情页选择「余额购买」直接支付，或点击「申请面交」和卖家约定时间地点。支付成功后商品立即下架，收到物品后记得确认收货。
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <ButtonLink href="/listings" variant="lime">去逛闲置</ButtonLink>
            <ButtonLink href="/sell" variant="outline"><Store className="h-4 w-4" /> 发布闲置</ButtonLink>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {filtered.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}
