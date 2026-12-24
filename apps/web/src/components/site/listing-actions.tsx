"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { CalendarClock, Handshake, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { MEETUP_SPOTS, toDatetimeLocalValue } from "@campus/shared";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export function ContactSellerButton({ listingId, className }: { listingId: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);

  async function startChat() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) {
        toast.error(json.error ?? "无法发起会话");
        return;
      }
      router.push(`/messages/${json.data.id}`);
    } catch {
      toast.error("网络不稳定，请稍后再试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="lg" onClick={startChat} loading={loading} className={className}>
      {!loading ? <MessageCircle className="h-4 w-4" /> : null}
      聊一聊
    </Button>
  );
}

export function ReserveButton({
  listing,
  viewer,
}: {
  listing: { id: string; title: string; meetupSpot: string; status: string; sellerId: string };
  viewer: { id: string; verificationStatus: string; status: string } | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const defaultDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  defaultDate.setHours(15, 0, 0, 0);
  const [meetupAt, setMeetupAt] = useState(toDatetimeLocalValue(defaultDate));
  const [meetupSpot, setMeetupSpot] = useState(listing.meetupSpot || MEETUP_SPOTS[0]);
  const [note, setNote] = useState("");

  if (!viewer) {
    return (
      <Button
        type="button"
        size="lg"
        className="w-full"
        onClick={() => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)}
      >
        <Handshake className="h-4 w-4" />
        登录后申请面交
      </Button>
    );
  }

  if (viewer.id === listing.sellerId) return null;

  if (listing.status !== "active") {
    return (
      <Button type="button" size="lg" disabled className="w-full">
        {listing.status === "reserved" ? "已被预约，暂时无法申请" : "这件闲置暂不可预约"}
      </Button>
    );
  }

  if (viewer.verificationStatus !== "verified") {
    return (
      <Button type="button" size="lg" className="w-full" onClick={() => router.push("/me/verify")}>
        <ShieldCheck className="h-4 w-4" />
        完成校园认证后申请面交
      </Button>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingId: listing.id, meetupAt, meetupSpot, note }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "提交失败，请重试");
      toast.success("面交申请已发送，等待卖家确认");
      setOpen(false);
      router.push("/orders");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "提交失败，请重试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button type="button" size="lg" className="w-full" onClick={() => setOpen(true)}>
        <Handshake className="h-4 w-4" />
        申请面交
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="申请面交"
        description="先和卖家约定时间地点，卖家确认后才算预约成功。本次面交预约不涉及在线扣款；也可以直接使用余额购买。"
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-2xl bg-forest-50/80 px-4 py-3 text-sm">
            <p className="font-semibold text-ink">{listing.title}</p>
            <p className="mt-1 text-xs text-ink-muted">商品将为你保留，等待卖家在 12 小时内确认。</p>
          </div>
          <Field label="面交时间" required>
            <div className="relative">
              <CalendarClock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input
                type="datetime-local"
                required
                value={meetupAt}
                min={toDatetimeLocalValue(new Date(Date.now() + 15 * 60 * 1000))}
                onChange={(event) => setMeetupAt(event.target.value)}
                className="pl-10"
              />
            </div>
          </Field>
          <Field label="面交地点" required hint="建议选择图书馆、食堂、学生活动中心等公共区域">
            <Input
              required
              value={meetupSpot}
              onChange={(event) => setMeetupSpot(event.target.value)}
              placeholder="例如：图书馆一楼大厅"
              maxLength={80}
            />
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {MEETUP_SPOTS.slice(0, 5).map((spot) => (
              <button
                key={spot}
                type="button"
                onClick={() => setMeetupSpot(spot)}
                className="rounded-full border border-forest-900/10 bg-white px-2.5 py-1 text-[11px] text-ink-soft transition hover:border-forest-500 hover:bg-forest-50"
              >
                {spot}
              </button>
            ))}
          </div>
          <Field label="给卖家留言" hint="选填，说明你的时间安排或想确认的细节">
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="例如：下课后过去，大概五点到，可以当面验货。"
              maxLength={200}
              className="min-h-20"
            />
          </Field>
          {error ? <p className="rounded-xl bg-coral-soft px-3.5 py-2.5 text-xs text-[#a13820]">{error}</p> : null}
          <div className="flex items-center gap-2 rounded-xl border border-forest-900/10 bg-cream px-3.5 py-2.5 text-xs text-ink-soft">
            <ShieldCheck className="h-4 w-4 shrink-0 text-forest-600" />
            本次为面交预约，不预先扣款，见面验货后由卖家核验交接码完成交易。
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>再想想</Button>
            <Button type="submit" loading={loading}>发送面交申请</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}