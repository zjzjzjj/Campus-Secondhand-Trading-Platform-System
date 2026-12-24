"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  ChevronRight,
  Heart,
  MessageCircle,
  ShieldCheck,
  Star,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { relativeTime } from "@campus/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

function iconFor(type: string) {
  if (type === "order") return <CalendarCheck className="h-4 w-4" />;
  if (type === "message") return <MessageCircle className="h-4 w-4" />;
  if (type === "review") return <Star className="h-4 w-4" />;
  if (type === "post_like") return <Heart className="h-4 w-4" />;
  if (type === "post_comment") return <MessageCircle className="h-4 w-4" />;
  if (type === "follow") return <UserPlus className="h-4 w-4" />;
  if (type === "system") return <ShieldCheck className="h-4 w-4" />;
  return <Bell className="h-4 w-4" />;
}

export function NotificationsPanel({ initialItems }: { initialItems: NotificationItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const unread = items.filter((item) => !item.readAt).length;

  async function markAll() {
    setBusy(true);
    try {
      const response = await fetch("/api/notifications/read-all", { method: "POST" });
      if (!response.ok) throw new Error();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      toast.success("已全部标为已读");
      router.refresh();
    } catch {
      toast.error("操作失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  }

  async function openItem(item: NotificationItem) {
    if (!item.readAt) {
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry)),
      );
      fetch(`/api/notifications/${item.id}/read`, { method: "POST" })
        .then(() => router.refresh())
        .catch(() => undefined);
    }
    if (item.link) router.push(item.link);
  }

  if (items.length === 0) {
    return (
      <div className="surface mt-5 flex flex-col items-center px-6 py-16 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-600">
          <Bell className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-ink">暂时没有通知</h2>
        <p className="mt-2 max-w-sm text-sm text-ink-muted">面交申请、认证结果和评价提醒都会出现在这里。</p>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs text-ink-muted">
          {unread > 0 ? `你有 ${unread} 条未读通知` : "所有通知都已读"}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={markAll} loading={busy} disabled={unread === 0}>
          <CheckCheck className="h-3.5 w-3.5" /> 全部标为已读
        </Button>
      </div>
      <div className="surface divide-y divide-forest-900/10 overflow-hidden">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openItem(item)}
            className={cn(
              "flex w-full items-start gap-3.5 px-4 py-4 text-left transition hover:bg-forest-50/60 sm:px-5",
              !item.readAt && "bg-lime-soft/35",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl",
                item.readAt ? "bg-forest-50 text-forest-600" : "bg-forest-800 text-lime",
              )}
            >
              {iconFor(item.type)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className={cn("text-sm text-ink", item.readAt ? "font-medium" : "font-bold")}>{item.title}</p>
                {!item.readAt ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-coral" /> : null}
              </div>
              <p className="mt-1 text-xs leading-5 text-ink-muted">{item.body}</p>
              <p className="mt-1.5 text-[10px] text-ink-muted/80">{relativeTime(item.createdAt)}</p>
            </div>
            {item.link ? <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-ink-muted" /> : null}
          </button>
        ))}
      </div>
    </div>
  );
}