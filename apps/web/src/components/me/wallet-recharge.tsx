"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Loader2, Plus, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { cn, yuan } from "@/lib/utils";

export type WalletTransactionItem = {
  id: string;
  orderId?: string | null;
  type: "recharge" | "gift" | "payment" | "refund" | "adjust" | "income" | "withdraw";
  amountCents: number;
  balanceAfterCents: number;
  description: string;
  createdAt: string;
};

const QUICK_AMOUNTS = [50, 100, 200, 500];
const WITHDRAW_QUICK_AMOUNTS = [20, 50, 100, 200];
const TYPE_LABEL: Record<WalletTransactionItem["type"], string> = {
  recharge: "余额充值",
  gift: "平台赠送",
  payment: "订单支付",
  refund: "订单退款",
  adjust: "余额调整",
  income: "售出货款",
  withdraw: "余额提现",
};

export function WalletRecharge({
  orderId, unsettled,
  initialBalanceCents,
  initialTransactions,
}: {
  orderId?: string;
  unsettled: { buying: number; selling: number };
  initialBalanceCents: number;
  initialTransactions: WalletTransactionItem[];
}) {
  const [balanceCents, setBalanceCents] = useState(initialBalanceCents);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [amount, setAmount] = useState("100");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState("50");
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  async function recharge(value: number) {
    if (!Number.isFinite(value) || value < 1) {
      setError("请输入至少 1 元的充值金额");
      return;
    }
    if (value > 5000) {
      setError("单次演示充值最多 5000 元");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/wallet/recharge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountYuan: Number(value.toFixed(2)) }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "充值失败，请稍后再试");
      setBalanceCents(json.data.balanceCents);
      if (!orderId) setTransactions((current) => [json.data.transaction as WalletTransactionItem, ...current]);
      toast.success(`演示充值 ${yuan(json.data.transaction.amountCents)} 成功`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "充值失败，请稍后再试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function withdraw(value: number) {
    if (!Number.isFinite(value) || value < 1) {
      setWithdrawError("请输入至少 1 元的提现金额");
      return;
    }
    if (value > 5000) {
      setWithdrawError("单次演示提现最多 5000 元");
      return;
    }
    if (Math.round(value * 100) > balanceCents) {
      setWithdrawError("提现金额超过当前可用余额");
      return;
    }
    setWithdrawLoading(true);
    setWithdrawError(null);
    try {
      const response = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountYuan: Number(value.toFixed(2)) }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "提现失败，请稍后再试");
      setBalanceCents(json.data.balanceCents);
      if (!orderId) setTransactions((current) => [json.data.transaction as WalletTransactionItem, ...current]);
      toast.success(`演示提现 ${yuan(Math.abs(json.data.transaction.amountCents))} 成功`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "提现失败，请稍后再试";
      setWithdrawError(message);
      toast.error(message);
    } finally {
      setWithdrawLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-[22px] bg-[linear-gradient(125deg,#163932_0%,#115748_52%,#265671_100%)] p-4 text-paper shadow-[0_22px_48px_-26px_rgba(14,45,33,0.7)] sm:p-7">
          <div
            className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(214,214,116,0.42),transparent_68%)] blur-2xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-24 left-1/4 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(110,196,168,0.32),transparent_70%)] blur-2xl"
            aria-hidden
          />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] text-lime backdrop-blur">
                <Wallet className="h-3.5 w-3.5" /> 账户余额 · 演示模式
              </span>
              <p className="mt-4 text-xs text-paper/85">当前可用余额（元）</p>
              <p className="mt-1 font-display break-all text-3xl font-extrabold tracking-tight min-[390px]:text-4xl sm:text-5xl">
                {yuan(balanceCents)}
              </p>
            </div>
            <span className="hidden h-12 w-12 shrink-0 sm:grid place-items-center rounded-2xl bg-white/10 text-lime ring-1 ring-white/15">
              <Wallet className="h-6 w-6" />
            </span>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-2 border-t border-white/20 pt-4">
            {(["buying", "selling"] as const).map(role => (
              <Link key={role} href={`/orders?tab=${role}&funds=pending`} className="text-xs text-white/90 hover:underline">
                {role === "buying" ? "已支付待处理" : "卖家待结算"} ↗
                <span className="mt-1 block text-lg font-semibold tabular-nums">{yuan(unsettled[role])}</span>
              </Link>
            ))}
          </div>
          <p className="relative mt-1 text-xs text-white/80">以上款项不计入可提现余额。</p>
          <div className="relative mt-6 rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="recharge-amount" className="text-[11px] text-paper/65">
                  充值金额（1–5000 元）
                </label>
                <div className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 focus-within:border-lime/60">
                  <span className="text-sm font-semibold text-paper/70">¥</span>
                  <input
                    id="recharge-amount"
                    type="number"
                    min={1}
                    max={5000}
                    step="0.01"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm text-paper outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void recharge(Number(amount))}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#a7f6d8] px-5 text-sm font-bold text-forest-950 transition hover:bg-[#b2f7ed] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {loading ? "处理中…" : "演示充值"}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 min-[380px]:grid-cols-4">
              {QUICK_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setAmount(String(value));
                    void recharge(value);
                  }}
                  className="min-h-11 rounded-xl border border-white/15 bg-white/[0.06] px-1 py-1.5 text-xs font-medium text-paper/85 transition hover:border-lime/50 hover:bg-white/15 disabled:opacity-50"
                >
                  充 ¥{value}
                </button>
              ))}
            </div>
            {error ? (
              <p className="mt-3 rounded-xl border border-red-200/25 bg-red-500/15 px-3 py-2 text-xs text-red-50" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <p className="relative mt-4 flex items-start gap-2 text-xs leading-5 text-paper/85">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime/80" />
            余额可直接用于购买站内闲置，买家确认收货后款项才进入卖家余额；充值与提现均为演示功能，不接入真实支付，不会产生真实扣款或打款。
          </p>
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <ArrowUpRight className="h-4 w-4 text-forest-700" /> 余额提现
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">演示提现会减少可用余额并写入流水，不会真实打款到银行卡</p>
            </div>
            <span className="rounded-full bg-[#fff2d8] px-2.5 py-1 text-[11px] font-medium text-[#9b6a17]">仅作演示</span>
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="withdraw-amount" className="text-[11px] text-ink-muted">
                提现金额（1–5000 元，可用 {yuan(balanceCents)}）
              </label>
              <div className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-forest-900/15 bg-cream/50 px-3 focus-within:border-forest-500">
                <span className="text-sm font-semibold text-ink-muted">¥</span>
                <input
                  id="withdraw-amount"
                  type="number"
                  min={1}
                  max={5000}
                  step="0.01"
                  inputMode="decimal"
                  value={withdrawAmount}
                  onChange={(event) => setWithdrawAmount(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={withdrawLoading}
              onClick={() => void withdraw(Number(withdrawAmount))}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-forest-900/15 bg-paper px-5 text-sm font-bold text-forest-900 transition hover:border-forest-600 hover:bg-forest-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {withdrawLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpRight className="h-4 w-4" />}
              {withdrawLoading ? "处理中…" : "演示提现"}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 min-[380px]:grid-cols-4">
            {WITHDRAW_QUICK_AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                disabled={withdrawLoading || Math.round(value * 100) > balanceCents}
                onClick={() => {
                  setWithdrawAmount(String(value));
                  void withdraw(value);
                }}
                className="min-h-11 rounded-xl border border-forest-900/10 bg-cream/60 px-1 py-1.5 text-xs font-medium text-ink-soft transition hover:border-forest-500 hover:bg-forest-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                提 ¥{value}
              </button>
            ))}
          </div>
          {withdrawError ? (
            <p className="mt-3 rounded-xl bg-coral-soft px-3 py-2 text-xs text-[#a13820]" role="alert">
              {withdrawError}
            </p>
          ) : null}
        </section>

        <section id="ledger" className="surface scroll-mt-20 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">余额流水</h2>
              <p className="mt-0.5 text-xs text-ink-muted">{orderId ? <Link className="underline" href="/me/wallet#ledger">订单 {orderId.slice(0,8).toUpperCase()} · 查看全部流水</Link> : "最近 30 条充值、提现、货款与交易记录"}</p>
            </div>
            <span className="rounded-full bg-forest-50 px-2.5 py-1 text-[11px] font-medium text-forest-700">
              共 {transactions.length} 条
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-forest-900/15 bg-cream/60 px-4 py-10 text-center">
              <p className="text-sm text-ink-muted">{orderId ? "本单暂无可关联的余额流水。待结算款项在确认收货后入账。" : "还没有余额流水，先体验一次演示充值吧。"}</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-forest-900/8">
              {transactions.map((item) => {
                const positive = item.amountCents > 0;
                return (
                  <li key={item.id} className="flex items-center gap-3 py-3.5 first:pt-1 last:pb-0">
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                        positive ? "bg-forest-50 text-forest-700" : "bg-[#fff2d8] text-[#9b6a17]",
                      )}
                    >
                      {positive ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{TYPE_LABEL[item.type] ?? item.type}</p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                        {item.orderId ? <Link className="underline" href={`/orders#order-${item.orderId}`}>{item.description.slice(0,-39)} ↗</Link> : item.description || "余额变动"} · {new Date(item.createdAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("text-sm font-bold", positive ? "text-forest-700" : "text-[#9b6a17]")}>
                        {positive ? "+" : "-"}{yuan(Math.abs(item.amountCents))}
                      </p>
                      <p className="mt-0.5 text-[10px] text-ink-muted">余额 {yuan(item.balanceAfterCents)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <div className="surface p-5">
          <h2 className="font-display text-base font-bold text-ink">关于余额与交易</h2>
          <ul className="mt-3 space-y-3 text-xs leading-5 text-ink-soft">
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
              余额可直接用于购买闲置，支付时买家余额扣减、商品立即标记为已卖出。卖家确认前可直接退款，确认后款项冻结，退款需经卖家或客服同意。
            </li>
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
              支付后请通过站内消息和卖家协商线下交付，收到并确认无误后在订单页点击「确认收货」，交易才会完成。
            </li>
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
              充值与提现均为演示操作，不接入真实支付或银行卡，每次变动都会记录金额、变动后余额与时间。
            </li>
          </ul>
        </div>
        <div className="rounded-3xl border border-forest-900/10 bg-lime-soft/70 p-5">
          <p className="text-sm font-bold text-forest-900">校园交付小贴士</p>
          <p className="mt-2 text-xs leading-5 text-forest-900/70">
            建议在图书馆、教学楼大厅等公共区域线下交付，收到物品确认无误后再点击确认收货；遇到问题保留站内聊天记录。
          </p>
        </div>
      </aside>
    </div>
  );
}