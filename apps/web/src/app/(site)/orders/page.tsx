import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CheckCircle2, Handshake, ShoppingBag, Store } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getOrdersForUser } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { OrderCard } from "@/components/orders/order-card";

export const metadata: Metadata = { title: "交易订单" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser("/orders");
  const { tab = "all" } = await searchParams;
  const orders = await getOrdersForUser(user.id);

  const tabs = [
    { key: "all", label: "全部订单", count: orders.length },
    { key: "buying", label: "我买到的", count: orders.filter((order) => order.role === "buyer").length },
    { key: "selling", label: "我卖出的", count: orders.filter((order) => order.role === "seller").length },
  ];
  const filtered = orders.filter((order) => {
    if (tab === "buying") return order.role === "buyer";
    if (tab === "selling") return order.role === "seller";
    return true;
  });
  const pendingConfirm = orders.filter((order) => order.role === "seller" && order.status === "pending_seller").length;
  const confirmed = orders.filter((order) => order.status === "confirmed").length;
  const awaitingReceipt = orders.filter((order) => order.status === "paid").length;
  const completed = orders.filter((order) => order.status === "completed").length;

  return (
    <div className="container-page pt-6 sm:pt-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Orders</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">交易订单</h1>
          <p className="mt-2 text-sm text-ink-muted">余额购买与面交预约都在这里，从支付、协商交付到确认收货清清楚楚。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SummaryChip icon={<ShoppingBag className="h-3.5 w-3.5" />} label="待我确认" value={pendingConfirm} highlight={pendingConfirm > 0} />
          <SummaryChip icon={<Handshake className="h-3.5 w-3.5" />} label="待面交" value={confirmed} />
          <SummaryChip icon={<CalendarCheck className="h-3.5 w-3.5" />} label="待收货" value={awaitingReceipt} highlight={awaitingReceipt > 0} />
          <SummaryChip icon={<CheckCircle2 className="h-3.5 w-3.5" />} label="已完成" value={completed} />
        </div>
      </div>

      <div className="mt-6 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {tabs.map((item) => (
          <Link
            key={item.key}
            href={item.key === "all" ? "/orders" : `/orders?tab=${item.key}`}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition",
              tab === item.key
                ? "border-forest-800 bg-forest-800 text-paper"
                : "border-forest-900/10 bg-paper text-ink-soft hover:border-forest-500",
            )}
          >
            {item.label}
            <span className={cn("rounded-full px-1.5 text-[10px]", tab === item.key ? "bg-white/15" : "bg-forest-50")}>{item.count}</span>
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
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

function SummaryChip({
  icon,
  label,
  value,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs",
        highlight
          ? "border-[#e8c98a] bg-[#fff6e3] font-semibold text-[#80540d]"
          : "border-forest-900/10 bg-paper text-ink-soft",
      )}
    >
      {icon}
      {label}
      <span className={cn("font-display text-sm font-extrabold", highlight ? "text-[#80540d]" : "text-forest-900")}>{value}</span>
    </span>
  );
}