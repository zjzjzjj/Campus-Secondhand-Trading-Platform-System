"use client";

import { useState } from "react";
import { ArrowDownLeft, Loader2, Plus, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { cn, yuan } from "@/lib/utils";

export type WalletTransactionItem = {
  id: string;
  type: "recharge" | "gift" | "payment" | "refund" | "adjust";
  amountCents: number;
  balanceAfterCents: number;
  description: string;
  createdAt: string;
};

const QUICK_AMOUNTS = [50, 100, 200, 500];
const TYPE_LABEL: Record<WalletTransactionItem["type"], string> = {
  recharge: "余额充值",
  gift: "平台赠送",
  payment: "订单支付",
  refund: "订单退款",
  adjust: "余额调整",
};

export function WalletRecharge({
  initialBalanceCents,
  initialTransactions,
}: {
  initialBalanceCents: number;
  initialTransactions: WalletTransactionItem[];
}) {
  const [balanceCents, setBalanceCents] = useState(initialBalanceCents);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [amount, setAmount] = useState("100");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setTransactions((current) => [json.data.transaction as WalletTransactionItem, ...current]);
      toast.success(`演示充值 ${yuan(json.data.transaction.amountCents)} 成功`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "充值失败，请稍后再试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(125deg,#0e2d21_0%,#1a4b36_52%,#356f4f_100%)] p-5 text-paper shadow-[0_22px_48px_-26px_rgba(14,45,33,0.7)] sm:p-7">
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
              <p className="mt-4 text-xs text-paper/60">当前可用余额（元）</p>
              <p className="mt-1 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
                {yuan(balanceCents)}
              </p>
            </div>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-lime ring-1 ring-white/15">
              <Wallet className="h-6 w-6" />
            </span>
          </div>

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
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-lime px-5 text-sm font-bold text-forest-950 transition hover:bg-[#e4e38a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {loading ? "处理中…" : "演示充值"}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setAmount(String(value));
                    void recharge(value);
                  }}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-paper/85 transition hover:border-lime/50 hover:bg-white/15 disabled:opacity-50"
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

          <p className="relative mt-4 flex items-start gap-2 text-[11px] leading-5 text-paper/60">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lime/80" />
            演示余额仅用于展示交易与充值流程，不会产生真实扣款；面交订单仍按线下当面交易流程完成，暂不自动扣减余额。
          </p>
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">余额流水</h2>
              <p className="mt-0.5 text-xs text-ink-muted">最近 30 条充值、赠送与交易记录</p>
            </div>
            <span className="rounded-full bg-forest-50 px-2.5 py-1 text-[11px] font-medium text-forest-700">
              共 {transactions.length} 条
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-forest-900/15 bg-cream/60 px-4 py-10 text-center">
              <p className="text-sm text-ink-muted">还没有余额流水，先体验一次演示充值吧。</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-forest-900/8">
              {transactions.map((item) => {
                const positive = item.type === "recharge" || item.type === "gift" || item.type === "refund";
                return (
                  <li key={item.id} className="flex items-center gap-3 py-3.5 first:pt-1 last:pb-0">
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                        positive ? "bg-forest-50 text-forest-700" : "bg-[#fff2d8] text-[#9b6a17]",
                      )}
                    >
                      <ArrowDownLeft className={cn("h-4 w-4", !positive && "rotate-180")} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{TYPE_LABEL[item.type] ?? item.type}</p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                        {item.description || "余额变动"} · {new Date(item.createdAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("text-sm font-bold", positive ? "text-forest-700" : "text-[#9b6a17]")}>
                        {positive ? "+" : "-"}{yuan(item.amountCents)}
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
              余额可用于后续站内担保交易与退款展示，当前版本先开放展示与演示充值。
            </li>
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
              每次充值都会记录金额、变动后余额与时间，方便随时核对。
            </li>
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
              线下见面时仍建议当面验货、当面确认收货，不要脱离平台私下转账。
            </li>
          </ul>
        </div>
        <div className="rounded-3xl border border-forest-900/10 bg-lime-soft/70 p-5">
          <p className="text-sm font-bold text-forest-900">校园面交小贴士</p>
          <p className="mt-2 text-xs leading-5 text-forest-900/70">
            约在图书馆、教学楼大厅等公共区域见面，验货无误后再确认完成订单；遇到问题保留站内聊天记录。
          </p>
        </div>
      </aside>
    </div>
  );
}