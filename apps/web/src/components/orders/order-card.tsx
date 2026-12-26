"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  KeyRound,
  MapPin,
  MessageSquareText,
  PackageCheck,
  Star,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  statusTone,
  ORDER_STATUS_HINT,
  ORDER_STATUS_LABEL,
  formatPrice,
  type OrderStatus,
} from "@campus/shared";
import type { OrderListDTO } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { Avatar, Stars } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RefundActions } from "./refund-actions";
import { Textarea } from "@/components/ui/input";

const MEETUP_STEPS = ["提交申请", "卖家确认", "当面交接", "交易完成"];
const BALANCE_STEPS = ["余额支付", "卖家确认", "确认收货", "交易完成"];

function stepIndex(status: OrderStatus, paymentMode: OrderListDTO["paymentMode"]) {
  if (paymentMode === "balance") {
    if (status === "balance_pending") return 1;
    if (status === "paid" || status === "frozen") return 2;
    if (status === "completed") return 4;
    return 0;
  }
  if (status === "pending_seller") return 1;
  if (status === "confirmed") return 2;
  if (status === "completed") return 4;
  return 0;
}

export function OrderCard({ order }: { order: OrderListDTO }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  async function callApi(path: string, body?: unknown, successText?: string) {
    setBusy(path);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败，请重试");
      if (successText) toast.success(successText);
      router.refresh();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败，请重试");
      router.refresh();
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function complete() {
    if (!/^\d{6}$/.test(code.trim())) {
      toast.error("请输入买家出示的 6 位交接码");
      return;
    }
    const ok = await callApi(`/api/orders/${order.id}/complete`, { code: code.trim() }, "交接码核验成功，交易已完成");
    if (ok) setCode("");
  }

  const [prompt, setPrompt] = useState<"cancel" | "receive" | "confirm" | null>(null);
  const actions = {
    cancel: ["取消面交", "取消后商品将重新上架。", "面交已取消，商品重新上架"],
    confirm: ["确认交易", "确认后货款冻结，买家确认收货后才会转入你的余额。", "交易已确认，款项已冻结"],
    receive: ["确认收货", order.status === "paid" ? "该历史订单已结算，请确认已收到商品。" : "确认后立即将货款转入卖家余额，无法再申请退款。请先验货。", "已确认收货，交易完成"],
  };
  const chatHref = order.conversationId ? `/messages/${order.conversationId}?order=${order.id}` : "/messages";
  async function submitAction() {
    if (!prompt || busy) return;
    await callApi(`/api/orders/${order.id}/${prompt}`, prompt === "cancel" ? { reason: "" } : undefined, actions[prompt][2]);
    setPrompt(null);
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault();
    const ok = await callApi(
      `/api/orders/${order.id}/review`,
      { rating, content: reviewText },
      "评价已提交，感谢你的反馈",
    );
    if (ok) {
      setReviewOpen(false);
      setReviewText("");
    }
  }

  const isBalanceOrder = order.paymentMode === "balance";
  const steps = isBalanceOrder ? BALANCE_STEPS : MEETUP_STEPS;
  const active = order.status === "pending_seller" || order.status === "confirmed";
  const awaitingReceipt = isBalanceOrder && (order.status === "paid" || order.status === "frozen");
  const refundInProgress = ["refund_pending", "refund_rejected", "disputed"].includes(order.status);
  const currentStep = stepIndex(order.status, order.paymentMode);
  const meetupDate = new Date(order.meetupAt);
  const paidDate = order.paidAt ? new Date(order.paidAt) : null;
  const expiredOrCancelled = order.status === "cancelled" || order.status === "expired";

  return (
    <article id={`order-${order.id}`} className="surface scroll-mt-24 overflow-hidden target:ring-2 target:ring-forest-500">
      {prompt && <Modal open title={actions[prompt][0]} onClose={() => { if (!busy) setPrompt(null); }}
        description={actions[prompt][1]}
        footer={<>
          <Button variant="outline" disabled={!!busy} onClick={() => setPrompt(null)}>返回</Button>
          <Button loading={!!busy} onClick={submitAction}>{actions[prompt][0]}</Button>
        </>}>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-forest-50 p-4">
          <span className="break-all text-sm">{order.listingTitle}</span>
          <strong className="shrink-0 tabular-nums">{formatPrice(order.priceCents)}</strong>
        </div>
      </Modal>}
      <div className="flex flex-col gap-3 border-b border-forest-900/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone={order.role === "buyer" ? "blue" : "lime"}>
            {order.role === "buyer" ? "我买到的" : "我卖出的"}
          </Badge>
          <Badge tone={isBalanceOrder ? "green" : "neutral"}>
            {isBalanceOrder ? "余额购买" : "面交预约"}
          </Badge>
          <span className="text-[11px] text-ink-muted">订单号 {order.id.slice(0, 8).toUpperCase()}</span>
          <span className="hidden text-[11px] text-ink-muted sm:inline">
            · 下单于 {new Date(order.createdAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isBalanceOrder && <span className="text-xs font-semibold text-forest-800">
            {order.status === "paid" ? "历史订单已结算" : order.status === "refunded" ? "已退回" :
              order.status === "completed" ? "已结算" : order.status === "balance_pending" ? "已支付" : "已冻结"} {formatPrice(order.priceCents)}
          </span>}
          <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABEL[order.status]}</Badge>
        </div>
      </div>

      <div className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0">
          <div className="flex gap-3.5">
            <Link href={`/listings/${order.listingId}`} className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-forest-50">
              {order.listingImage ? <img src={order.listingImage} alt="" className="h-full w-full object-cover" /> : null}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/listings/${order.listingId}`} className="line-clamp-2 font-display text-base font-bold leading-snug text-ink transition hover:text-forest-700">
                {order.listingTitle}
              </Link>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="font-display text-xl font-extrabold text-forest-900">{formatPrice(order.priceCents)}</span>
                <span className="text-xs text-ink-muted">·</span>
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                  <Avatar name={order.counterpartName} size="xs" />
                  <span>
                    {order.role === "buyer" ? `卖家 ${order.sellerName}` : `买家 ${order.buyerName}`}
                  </span>
                  <Link
                    href={`/community/user/${order.counterpartId}#reviews`}
                    className="inline-flex items-center gap-1 rounded-full bg-cream/80 px-2 py-0.5 text-[10px] font-medium text-ink-soft transition hover:bg-forest-50 hover:text-forest-800"
                    title="查看对方信誉与评价"
                  >
                    {order.counterpartReviewCount > 0 ? (
                      <>
                        <Star className="h-3 w-3 fill-[#e6a817] text-[#e6a817]" />
                        {order.role === "buyer" ? "卖家" : "买家"}信誉 {order.counterpartRating.toFixed(1)}
                        <span className="text-ink-muted">({order.counterpartReviewCount})</span>
                      </>
                    ) : (
                      <span className="text-ink-muted">暂无信誉评分</span>
                    )}
                  </Link>
                </span>
              </div>
            </div>
          </div>

          {!expiredOrCancelled && !refundInProgress && order.status !== "refunded" ? (
            <div className="mt-5">
              <div className="flex items-start">
                {steps.map((label, index) => {
                  const done = index < currentStep;
                  const current = index === currentStep;
                  return (
                    <div key={label} className="relative flex flex-1 flex-col items-center">
                      {index < steps.length - 1 ? (
                        <span
                          className={cn(
                            "absolute left-1/2 top-3 h-0.5 w-full",
                            index < currentStep - 1 ? "bg-forest-600" : "bg-forest-900/10",
                          )}
                        />
                      ) : null}
                      <span
                        className={cn(
                          "relative z-10 grid h-6 w-6 place-items-center rounded-full border-2 text-[10px] font-bold",
                          done
                            ? "border-forest-700 bg-forest-700 text-white"
                            : current
                              ? "border-forest-700 bg-lime text-forest-950"
                              : "border-forest-900/15 bg-paper text-ink-muted",
                        )}
                      >
                        {done ? <Check className="h-3 w-3" /> : index + 1}
                      </span>
                      <span aria-current={current ? "step" : undefined} className={cn("mt-1.5 text-center text-xs", done || current ? "font-semibold text-forest-800" : "text-ink-muted")}>
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-4 grid gap-2 rounded-2xl bg-forest-50/60 p-3.5 text-xs sm:grid-cols-2">
            {isBalanceOrder ? (
              <>
                <div className="flex items-start gap-2">
                  <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
                  <div>
                    <p className="text-ink-muted">余额支付</p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {formatPrice(order.paidCents ?? order.priceCents)}
                      {paidDate
                        ? ` · ${paidDate.toLocaleString("zh-CN", {
                            month: "numeric",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <PackageCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
                  <div>
                    <p className="text-ink-muted">线下交付</p>
                    <p className="mt-0.5 font-semibold text-ink">交付参考地点 · {order.meetupSpot}</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2">
                  <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
                  <div>
                    <p className="text-ink-muted">约定面交时间</p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {meetupDate.toLocaleString("zh-CN", {
                        month: "numeric",
                        day: "numeric",
                        weekday: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
                  <div>
                    <p className="text-ink-muted">面交地点</p>
                    <p className="mt-0.5 font-semibold text-ink">{order.meetupSpot}</p>
                  </div>
                </div>
              </>
            )}
            {order.note ? (
              <div className="flex items-start gap-2 sm:col-span-2">
                <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
                <div>
                  <p className="text-ink-muted">买家留言</p>
                  <p className="mt-0.5 leading-5 text-ink-soft">{order.note}</p>
                </div>
              </div>
            ) : null}
          </div>

          {isBalanceOrder && (refundInProgress || order.resolution || order.status === "refunded") ? (
            <div className="mt-3 space-y-1 break-words rounded-2xl bg-forest-50 px-3.5 py-3 text-xs leading-5">
              {order.refundRequestedAt && <p className="font-medium">申请时间 · {new Date(order.refundRequestedAt).toLocaleString("zh-CN")}</p>}
              {order.refundReason && <p>退款原因：{order.refundReason}</p>}
              {order.sellerReply && <p>卖家回复：{order.sellerReply}</p>}
              {order.resolution && <p>客服意见：{order.resolution}</p>}
              {order.status === "refunded" && <p>退款金额：{formatPrice(order.priceCents)}</p>}
            </div>
          ) : null}

          {expiredOrCancelled ? (
            <div className="mt-3 rounded-2xl bg-coral-soft px-3.5 py-3 text-xs leading-5 text-[#a13820]">
              {order.cancelReason || ORDER_STATUS_HINT[order.status]}。商品已经重新上架，如果仍有需要可以回到商品页重新申请。
            </div>
          ) : null}
        </div>

        <div className="flex flex-col justify-start gap-3 rounded-2xl border border-forest-900/10 bg-cream/50 p-3.5 lg:border-0 lg:border-l lg:bg-transparent lg:p-0 lg:pl-5">
          <div>
            {isBalanceOrder && <Link href={`/me/wallet?order=${order.id}#ledger`} className="mb-2 inline-block text-xs text-forest-700 underline">查看订单流水</Link>}
            <p className="text-xs font-semibold text-ink">{ORDER_STATUS_HINT[order.status]}</p>
            {active ? (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-muted">
                <Clock3 className="h-3 w-3" />
                {order.status === "pending_seller" ? "卖家 12 小时内未确认会自动关闭" : "超时未完成会自动关闭并重新上架"}
              </p>
            ) : awaitingReceipt ? (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-muted">
                <Clock3 className="h-3 w-3" />
                {order.role === "buyer" ? "收到物品并确认无误后，点击确认收货" : "等待买家收到物品后确认收货"}
              </p>
            ) : isBalanceOrder && order.status === "completed" ? (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-muted">
                <CheckCircle2 className="h-3 w-3" />
                款项已结算到卖家余额，双方可互评
              </p>
            ) : null}
          </div>

          {order.role === "seller" && order.status === "pending_seller" ? (
            <div className="space-y-2">
              <Button
                type="button"
                className="w-full"
                loading={busy === `/api/orders/${order.id}/confirm`}
                onClick={() => callApi(`/api/orders/${order.id}/confirm`, undefined, "已确认面交，等待买家到场")}
              >
                <CheckCircle2 className="h-4 w-4" /> 确认面交
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                loading={busy === `/api/orders/${order.id}/reject`}
                onClick={() => callApi(`/api/orders/${order.id}/reject`, undefined, "已婉拒申请，商品重新上架")}
              >
                <X className="h-4 w-4" /> 婉拒申请
              </Button>
            </div>
          ) : null}

          {order.role === "buyer" && order.status === "confirmed" && order.handoverCode ? (
            <div className="rounded-2xl border border-forest-700/20 bg-lime-soft p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-forest-900">
                <KeyRound className="h-3.5 w-3.5" /> 我的面交交接码
              </p>
              <div className="mt-2 flex gap-1.5">
                {order.handoverCode.split("").map((digit, index) => (
                  <span key={index} className="grid h-10 flex-1 place-items-center rounded-xl bg-forest-900 font-display text-xl font-extrabold text-lime">
                    {digit}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-4 text-forest-900/70">
                见面验货确认无误后再出示给卖家，由卖家输入核验完成交易。
              </p>
            </div>
          ) : null}

          {order.role === "seller" && order.status === "confirmed" ? (
            <div className="rounded-2xl border border-forest-700/20 bg-forest-50 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-forest-900">
                <KeyRound className="h-3.5 w-3.5" /> 核验买家交接码
              </p>
              <p className="mt-1 text-[11px] leading-4 text-ink-muted">当面验货无误后，输入买家出示的 6 位数字。</p>
              <div className="mt-2.5 flex gap-2">
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  placeholder="6 位交接码"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-forest-900/15 bg-paper px-3 text-center font-mono text-base font-bold tracking-[0.3em] outline-none focus:border-forest-500"
                />
                <Button
                  type="button"
                  onClick={complete}
                  loading={busy === `/api/orders/${order.id}/complete`}
                  disabled={code.length !== 6}
                  className="shrink-0"
                >
                  完成交易
                </Button>
              </div>
            </div>
          ) : null}

          {order.status === "balance_pending" && order.role === "seller" && (
            <Button loading={!!busy} onClick={() => setPrompt("confirm")}>确认交易</Button>
          )}

          {isBalanceOrder && (
            <RefundActions key={order.status} id={order.id} status={order.status} role={order.role}
              requestedAt={order.refundRequestedAt} amount={order.priceCents} />
          )}
          {(refundInProgress || order.status === "balance_pending") && (
            <Link className="text-center text-xs text-forest-800 underline" href={chatHref}>去站内消息协商</Link>
          )}

          {awaitingReceipt && order.role === "buyer" ? (
            <div className="space-y-2">
              <Button
                type="button"
                className="w-full"
                loading={busy === `/api/orders/${order.id}/receive`}
                onClick={() => setPrompt("receive")}
              >
                <PackageCheck className="h-4 w-4" /> 确认收货
              </Button>
              <Link
                href={chatHref}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-forest-900/15 bg-paper text-xs font-semibold text-forest-800 transition hover:border-forest-500 hover:bg-forest-50"
              >
                去站内消息协商交付
              </Link>
              <p className="text-center text-[10px] leading-4 text-ink-muted">
                确认收货后交易完成，无法再申请退款。
              </p>
            </div>
          ) : null}

          {awaitingReceipt && order.role === "seller" ? (
            <div className="space-y-2 rounded-2xl border border-forest-700/15 bg-forest-50 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-forest-900">
                <Wallet className="h-3.5 w-3.5" /> 等待买家确认收货
              </p>
              <p className="text-[11px] leading-5 text-ink-muted">
                买家已支付 {formatPrice(order.paidCents ?? order.priceCents)}，请通过站内消息约定时间地点完成线下交付，等待买家确认收货。
              </p>
              <Link
                href={chatHref}
                className="flex h-9 w-full items-center justify-center rounded-xl bg-forest-800 text-xs font-semibold text-paper transition hover:bg-forest-700"
              >
                联系买家协商交付
              </Link>
            </div>
          ) : null}

          {active ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              loading={busy === `/api/orders/${order.id}/cancel`}
              onClick={() => setPrompt("cancel")}
              className="w-full text-ink-muted hover:text-coral"
            >
              取消这次面交
            </Button>
          ) : null}

          {order.status === "completed" ? (
            <div>
              {order.myReviewed ? (
                <div className="rounded-2xl bg-forest-50/70 p-3 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-forest-800">
                    <Stars value={order.myReview?.rating ?? 5} size={12} /> 我的评价
                  </p>
                  <p className="mt-1 text-ink-soft">{order.myReview?.content || "未填写文字评价"}</p>
                  {order.counterpartReview ? (
                    <p className="mt-2 border-t border-forest-900/10 pt-2 text-ink-muted">
                      对方评价：{order.counterpartReview.rating} 星 · {order.counterpartReview.content || "未填写文字"}
                    </p>
                  ) : (
                    <p className="mt-2 text-[11px] text-ink-muted">等待对方评价</p>
                  )}
                </div>
              ) : !reviewOpen ? (
                <Button type="button" variant="lime" className="w-full" onClick={() => setReviewOpen(true)}>
                  <Star className="h-4 w-4" /> 评价这次交易
                </Button>
              ) : (
                <form onSubmit={submitReview} className="rounded-2xl border border-forest-900/10 bg-cream/70 p-3">
                  <p className="text-xs font-semibold text-ink">
                    给 {order.counterpartName} 打个分
                    <span className="ml-1.5 font-normal text-ink-muted">
                      （{order.role === "buyer" ? "卖家" : "买家"}当前信誉{" "}
                      {order.counterpartReviewCount > 0
                        ? `${order.counterpartRating.toFixed(1)} 分 · ${order.counterpartReviewCount} 条评价`
                        : "暂无"}
                      ）
                    </span>
                  </p>
                  <div className="mt-2 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        aria-label={`${value} 星`}
                        className="p-0.5"
                      >
                        <Star className={cn("h-5 w-5", value <= rating ? "fill-[#e6a817] text-[#e6a817]" : "text-forest-900/20")} />
                      </button>
                    ))}
                    <span className="ml-1 text-xs text-ink-muted">{rating} 星</span>
                  </div>
                  <Textarea
                    value={reviewText}
                    onChange={(event) => setReviewText(event.target.value)}
                    placeholder="说说物品是否如实描述、交付是否顺畅（选填）"
                    maxLength={300}
                    className="mt-2 min-h-16 bg-paper text-xs"
                  />
                  <div className="mt-2 flex justify-end gap-1.5">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setReviewOpen(false)}>取消</Button>
                    <Button type="submit" size="sm" loading={busy === `/api/orders/${order.id}/review`}>提交评价</Button>
                  </div>
                </form>
              )}
            </div>
          ) : null}

          <Link href={`/listings/${order.listingId}`} className="text-center text-[11px] text-ink-muted underline underline-offset-2 hover:text-forest-800">
            查看商品详情
          </Link>
        </div>
      </div>
    </article>
  );
}
