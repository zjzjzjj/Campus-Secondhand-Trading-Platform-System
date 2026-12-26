import { and, asc, desc, eq, gte, inArray, like } from "drizzle-orm";
import { auditLogs, conversations, getDb, listings, meetupOrders, messages } from "@campus/db";
import { cnDate, formatPrice } from "@campus/shared";
import { requireAdmin } from "@/lib/auth";
import { RefundActions } from "@/components/orders/refund-actions";

export default async function RefundsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await requireAdmin();
  const db = getDb();
  const query = (await searchParams).q;
  const q = typeof query === "string" ? query.trim().replace(/[^a-z0-9-]/gi, "").slice(0,36) : "";
  const records = await db.select().from(auditLogs).where(and(
    eq(auditLogs.targetType, "order"), inArray(auditLogs.action, ["resolve_refund", "resolve_resume"]),
    q ? like(auditLogs.targetId, q + "%") : undefined,
  )).orderBy(desc(auditLogs.createdAt)).limit(30);
  const cases = await db.select({ order: meetupOrders, title: listings.title, conversationId: conversations.id })
    .from(meetupOrders).innerJoin(listings, eq(listings.id, meetupOrders.listingId))
    .innerJoin(conversations, and(eq(conversations.listingId, meetupOrders.listingId),
      eq(conversations.buyerId, meetupOrders.buyerId), eq(conversations.sellerId, meetupOrders.sellerId)))
    .where(and(eq(meetupOrders.status, "disputed"), q ? like(meetupOrders.id, q + "%") : undefined)).orderBy(asc(meetupOrders.refundRequestedAt));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">退款介入 · {cases.length}</h1>
      <form className="flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={q} className="input-base min-w-0 max-w-sm" aria-label="查询订单号" placeholder="完整订单号或前几位" />
        <button className="rounded-xl bg-forest-800 px-5 py-3 text-sm text-white">查询</button>
      </form>
      {!cases.length && <p>暂无待处理的退款争议。</p>}
      {await Promise.all(cases.map(async ({ order, title, conversationId }) => {
        if ([order.buyerId, order.sellerId].includes(admin.id)) return <p key={order.id}>本人参与的交易请由其他管理员处理。</p>;
        const history = await db.select().from(messages)
          .where(and(eq(messages.conversationId, conversationId), gte(messages.createdAt, order.createdAt)))
          .orderBy(asc(messages.createdAt));
        return (
          <article key={order.id} className="space-y-3 rounded-2xl bg-paper p-5 text-sm break-all">
            <h2 className="font-bold">{title} · {formatPrice(order.paidCents ?? 0)}</h2>
            <p className="text-xs text-ink-muted">订单 {order.id} · {cnDate(order.createdAt)}</p>
            <p>已等待客服处理 {Math.max(0, Math.floor((Date.now() - order.updatedAt.getTime()) / 60000))} 分钟</p>
            <p>买家申请理由：{order.refundReason}</p>
            <p>卖家回复：{order.sellerReply || "超时未处理"}</p>
            <details>
              <summary className="cursor-pointer font-medium">查看下单后的站内消息（{history.length}）</summary>
              <div className="max-h-80 overflow-y-auto">
                {history.map(m => (
                  <p key={m.id} className="border-b py-2">
                    {cnDate(m.createdAt)} · {m.type === "system" ? "系统" : m.senderId === order.buyerId ? "买家" : "卖家"}：{m.content}
                    {m.imageUrl && /^(https?:\/\/|\/[^/])/.test(m.imageUrl) &&
                      <a href={m.imageUrl} target="_blank" rel="noreferrer" className="underline">查看图片</a>}
                  </p>
                ))}
              </div>
            </details>
            <RefundActions id={order.id} status={order.status} role="admin" amount={order.paidCents ?? 0}
              requestedAt={order.refundRequestedAt?.toISOString() ?? null} />
          </article>
        );
      }))}
      <h2 className="pt-5 text-lg font-bold">最近裁决</h2>
      <div className="overflow-x-auto rounded-xl bg-paper p-4">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead><tr><th>订单号</th><th>结果</th><th>裁决依据</th><th>时间</th></tr></thead>
          <tbody>{records.map(r => <tr key={r.id} className="border-t border-forest-900/10">
            <td className="py-3 pr-3" title={r.targetId}>{r.targetId.slice(0,8).toUpperCase()}</td>
            <td className="whitespace-nowrap pr-3">{r.action === "resolve_refund" ? "全额退款" : "恢复待收货"}</td>
            <td className="break-all pr-4">{r.detail}</td><td>{cnDate(r.createdAt)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
