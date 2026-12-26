"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, MessageCircle, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@campus/shared";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

const STEPS = ["余额支付", "卖家确认", "确认收货"];

export function BalancePurchaseButton({
  listing,
  viewer,
  walletBalanceCents,
}: {
  listing: {
    id: string;
    title: string;
    priceCents: number;
    meetupSpot: string;
    status: string;
    sellerId: string;
  };
  viewer: { id: string; verificationStatus: string; status: string } | null;
  walletBalanceCents: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  if (!viewer) {
    return (
      <Button
        type="button"
        size="lg"
        className="w-full"
        onClick={() => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)}
      >
        <Wallet className="h-4 w-4" />
        登录后余额购买
      </Button>
    );
  }

  if (viewer.id === listing.sellerId) return null;

  if (listing.status !== "active") {
    return (
      <Button type="button" size="lg" disabled className="w-full">
        {listing.status === "sold"
          ? "已卖出"
          : listing.status === "reserved"
            ? "已被预约，暂时无法购买"
            : "这件闲置暂不可购买"}
      </Button>
    );
  }

  if (viewer.status === "banned") {
    return (
      <Button type="button" size="lg" disabled className="w-full">
        账号受限，无法购买
      </Button>
    );
  }

  if (viewer.verificationStatus !== "verified") {
    return (
      <Button type="button" size="lg" className="w-full" onClick={() => router.push("/me/verify")}>
        <ShieldCheck className="h-4 w-4" />
        完成校园认证后余额购买
      </Button>
    );
  }

  const shortfallCents = Math.max(0, listing.priceCents - walletBalanceCents);
  const balanceAfterCents = walletBalanceCents - listing.priceCents;
  const sufficient = shortfallCents === 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/orders/purchase", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingId: listing.id, note }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) {
        if (response.status === 402 && typeof json?.["error"] === "string") {
          setError(json["error"]);
        }
        throw new Error(json.error ?? "支付失败，请稍后再试");
      }
      toast.success("支付成功，等待卖家确认交易");
      setOpen(false);
      router.push(`/orders?tab=buying#order-${json.data.id}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "支付失败，请稍后再试";
      setError(message);
      toast.error(message);
      if (responseNeedsRefresh(message)) router.refresh();
    } finally {
      setLoading(false);
    }
  }

  function responseNeedsRefresh(message: string) {
    return /售出|预约|进行中|不可购买/.test(message);
  }

  return (
    <>
      <Button type="button" size="lg" className="w-full" onClick={() => setOpen(true)}>
        <Wallet className="h-4 w-4" />
        余额购买 · {formatPrice(listing.priceCents)}
      </Button>
      <Modal
        open={open}
        onClose={() => {
          if (!loading) setOpen(false);
        }}
        title="余额购买"
        description="确认后立即从余额扣款，商品会下架并标记为已卖出。"
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-2xl bg-forest-50/80 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="line-clamp-1 text-sm font-semibold text-ink">{listing.title}</p>
                <p className="mt-1 text-[11px] text-ink-muted">参考交付地点：{listing.meetupSpot}</p>
              </div>
              <p className="shrink-0 font-display text-xl font-extrabold text-forest-900">
                {formatPrice(listing.priceCents)}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-forest-900/10 pt-3 text-xs">
              <span className="text-ink-muted">当前可用余额</span>
              <span className="font-semibold text-ink">{formatPrice(walletBalanceCents)}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-ink-muted">支付后余额</span>
              {sufficient ? (
                <span className="font-semibold text-forest-800">{formatPrice(balanceAfterCents)}</span>
              ) : (
                <span className="font-semibold text-[#a13820]">余额不足，还差 {formatPrice(shortfallCents)}</span>
              )}
            </div>
          </div>

          <ol className="grid grid-cols-3 gap-2 text-center">
            {STEPS.map((label, index) => (
              <li key={label} className="rounded-2xl border border-forest-900/10 bg-cream/50 px-2 py-2.5">
                <span className="mx-auto grid h-6 w-6 place-items-center rounded-full bg-forest-800 font-display text-[11px] font-bold text-lime">
                  {index + 1}
                </span>
                <p className="mt-1.5 text-[11px] font-medium leading-4 text-ink-soft">{label}</p>
              </li>
            ))}
          </ol>

          <p className="rounded-xl border border-forest-900/10 bg-cream/70 px-3.5 py-2.5 text-[11px] leading-5 text-ink-muted">
            卖家确认前可直接退款。确认后款项冻结，退款需经卖家或客服同意。请通过站内消息和卖家协商线下交付，<strong className="font-semibold text-ink-soft">收到物品并确认无误后</strong>再到订单页点击「确认收货」，届时款项转给卖家。
          </p>

          <Field label="给卖家留言" hint="选填，例如方便交付的时间和地点">
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：今天傍晚方便在图书馆一楼大厅交付吗？"
              maxLength={200}
              className="min-h-20"
            />
          </Field>

          {error ? (
            <p className="rounded-xl bg-coral-soft px-3.5 py-2.5 text-xs leading-5 text-[#a13820]" role="alert">
              {error}
            </p>
          ) : null}

          {!sufficient ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fff6e3] px-3.5 py-2.5 text-xs text-[#80540d]">
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5" /> 余额不足，先充值再回来购买
              </span>
              <Link
                href="/me/wallet"
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
                onClick={() => setOpen(false)}
              >
                去充值 <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}

          <div className="flex items-center gap-2 rounded-xl border border-forest-900/10 bg-cream px-3.5 py-2.5 text-[11px] leading-5 text-ink-soft">
            <ShieldCheck className="h-4 w-4 shrink-0 text-forest-600" />
            请在站内消息里约定交付时间与地点，不要脱离平台向陌生账号转账。
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" disabled={loading} onClick={() => setOpen(false)}>
              再想想
            </Button>
            {sufficient ? (
              <Button type="submit" loading={loading}>
                <CheckCircle2 className="h-4 w-4" />
                确认支付 {formatPrice(listing.priceCents)}
              </Button>
            ) : (
              <Link
                href="/me/wallet"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-forest-800 px-4 text-sm font-semibold text-paper transition hover:bg-forest-700"
              >
                <Wallet className="h-4 w-4" /> 去我的钱包充值
              </Link>
            )}
          </div>
          <p className="flex items-center justify-center gap-1.5 text-[10px] text-ink-muted">
            <MessageCircle className="h-3 w-3" /> 支付后可在订单卡片或站内消息继续和卖家沟通
          </p>
        </form>
      </Modal>
    </>
  );
}