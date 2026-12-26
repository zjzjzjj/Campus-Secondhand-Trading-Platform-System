"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  ImagePlus,
  Info,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { io, type Socket } from "socket.io-client";
import { toast } from "sonner";
import { ORDER_STATUS_LABEL, LISTING_STATUS_LABEL, formatPrice } from "@campus/shared";
import { Avatar } from "@/components/ui/avatar";
import { Badge, VerificationBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ChatMessageView = {
  id: string;
  senderId: string;
  senderName: string | null;
  senderRole: "buyer" | "seller" | "system";
  type: "text" | "image" | "system";
  content: string;
  imageUrl: string | null;
  createdAt: string;
};

type ChatRoomProps = {
  order: { id: string; status: string; paidCents: number | null } | null;
  conversationId: string;
  conversation: { buyerId: string; sellerId: string; role: "buyer" | "seller" };
  listing: { id: string; title: string; priceCents: number; status: string; imageUrl: string | null };
  counterpart: { id: string; name: string; verified: boolean };
  initialMessages: ChatMessageView[];
  currentUserId: string;
};

function sortMessages(items: ChatMessageView[]) {
  return [...items].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

function mergeMessages(current: ChatMessageView[], incoming: ChatMessageView[]) {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) map.set(item.id, item);
  return sortMessages(Array.from(map.values()));
}

export function ChatRoom({
  order,
  conversationId,
  conversation,
  listing,
  counterpart,
  initialMessages,
  currentUserId,
}: ChatRoomProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [connected, setConnected] = useState(false);
  const messagesRef = useRef(messages);
  const follow = useRef(true);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const refreshTimerRef = useRef<number | null>(null);

  messagesRef.current = messages;

  const refreshSidebar = useCallback(() => {
    window.dispatchEvent(new Event("campus:messages-refresh"));
  }, []);

  const markRead = useCallback(async () => {
    try {
      await fetch(`/api/conversations/${conversationId}/read`, { method: "POST" });
    } catch {
      // 忽略已读上报失败
    }
  }, [conversationId]);

  const notifyNewMessages = useCallback(
    (hasNew: boolean) => {
      if (!hasNew) return;
      refreshSidebar();
      markRead();
      if (refreshTimerRef.current) window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = window.setTimeout(() => router.refresh(), 300);
    },
    [markRead, refreshSidebar, router],
  );

  const fetchLatest = useCallback(async () => {
    const current = messagesRef.current;
    const latest = current[current.length - 1];
    const after = latest?.createdAt ?? new Date(0).toISOString();
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages?after=${encodeURIComponent(after)}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const json = await response.json();
      const incoming = (json.data?.messages ?? []) as ChatMessageView[];
      if (incoming.length > 0) {
        setMessages((prev) => mergeMessages(prev, incoming));
        notifyNewMessages(true);
      }
    } catch {
      // 轮询失败时静默等待下一次
    }
  }, [conversationId, notifyNewMessages]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (follow.current) endRef.current?.scrollIntoView({ block: "end" });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [messages.length]);

  useEffect(() => {
    markRead();
    fetchLatest();
    const interval = window.setInterval(fetchLatest, 6000);
    return () => {
      window.clearInterval(interval);
      if (refreshTimerRef.current) window.clearTimeout(refreshTimerRef.current);
    };
  }, [fetchLatest, markRead]);

  useEffect(() => {
    let baseUrl = process.env.NEXT_PUBLIC_REALTIME_URL || window.location.origin;
    try {
      const parsed = new URL(baseUrl);
      const localHosts = new Set(["localhost", "127.0.0.1"]);
      if (localHosts.has(parsed.hostname) && !localHosts.has(window.location.hostname)) {
        // 手机通过局域网地址访问时，把 localhost 替换为当前页面主机
        parsed.hostname = window.location.hostname;
        baseUrl = parsed.toString().replace(/\/$/, "");
      }
    } catch {
      // 地址解析失败时沿用原始配置
    }
    let socket: Socket | null = null;
    try {
      socket = io(baseUrl, {
        withCredentials: true,
        transports: ["websocket", "polling"],
        reconnectionDelay: 1500,
        timeout: 4000,
      });
      socket.on("connect", () => setConnected(true));
      socket.on("disconnect", () => setConnected(false));
      socket.on("connect_error", () => setConnected(false));
      socket.on("message:new", (payload: { conversationId?: string; message?: ChatMessageView }) => {
        if (payload?.conversationId !== conversationId || !payload.message) return;
        setMessages((prev) => mergeMessages(prev, [payload.message as ChatMessageView]));
        if (payload.message.senderId !== currentUserId) {
          notifyNewMessages(true);
        }
      });
    } catch {
      setConnected(false);
    }
    return () => {
      socket?.disconnect();
    };
  }, [conversationId, currentUserId, notifyNewMessages]);

  const groupedMessages = useMemo(() => messages, [messages]);

  async function sendText() {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "text", content }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "消息发送失败");
      const message = json.data.message as ChatMessageView;
      setMessages((prev) => mergeMessages(prev, [message]));
      setText("");
      refreshSidebar();
      if (json.data.masked) toast.info("消息中包含敏感词，已自动打码处理");
      inputRef.current?.focus();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "消息发送失败");
    } finally {
      setSending(false);
    }
  }

  async function sendImage(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("仅支持 JPG、PNG、WebP 图片");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error("图片不能超过 6MB");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: form });
      const uploadJson = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok || !uploadJson.ok) throw new Error(uploadJson.error ?? "图片上传失败");
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "image", content: "", imageUrl: uploadJson.data.url }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "图片发送失败");
      setMessages((prev) => mergeMessages(prev, [json.data.message as ChatMessageView]));
      refreshSidebar();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "图片发送失败");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex h-full w-full flex-col">
      <header className="flex items-center gap-3 border-b border-forest-900/10 px-4 py-3">
        <Link
          href="/messages"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-forest-50 lg:hidden"
          aria-label="返回会话列表"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <Avatar name={counterpart.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate font-display text-base font-bold text-ink">{counterpart.name}</h2>
            {counterpart.verified ? <VerificationBadge status="verified" compact /> : null}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
            {connected ? (
              <>
                <Wifi className="h-3 w-3 text-forest-600" /> 实时连接中
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" /> 自动同步中
              </>
            )}
            <span className="mx-0.5 text-forest-900/20">·</span>
            {conversation.role === "buyer" ? "你正在咨询卖家" : "你正在以卖家身份沟通"}
          </p>
        </div>
        <Link href={`/listings/${listing.id}`} className="hidden shrink-0 items-center gap-1 text-xs font-medium text-forest-700 hover:text-forest-900 sm:inline-flex">
          查看商品 <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <div className="flex items-center gap-3 border-b border-forest-900/10 bg-cream/60 px-4 py-2.5">
        <Link href={`/listings/${listing.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-forest-50">
            {listing.imageUrl ? <img src={listing.imageUrl} alt="" className="h-full w-full object-cover" /> : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ink">{listing.title}</p>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="font-display text-sm font-extrabold text-forest-900">{formatPrice(order?.paidCents ?? listing.priceCents)}</span>
              <Badge tone={listing.status === "active" ? "green" : listing.status === "reserved" ? "amber" : listing.status === "sold" ? "neutral" : "red"}>
                {LISTING_STATUS_LABEL[listing.status] ?? listing.status}
              </Badge>
            </div>
          </div>
        </Link>
        {order && <Link href={`/orders#order-${order.id}`} className="shrink-0 text-right text-xs font-medium text-forest-700">
          {ORDER_STATUS_LABEL[order.status]}<br/>查看订单 →
        </Link>}
        {conversation.role === "buyer" && listing.status === "active" && !order ? (
          <ButtonLink href={`/listings/${listing.id}`} variant="lime" size="sm" className="shrink-0">
            去申请面交
          </ButtonLink>
        ) : null}
      </div>

      <div className="flex items-center justify-center gap-1.5 border-b border-[#e8c98a]/40 bg-[#fff9ed] px-4 py-1.5 text-[10px] text-[#80540d]">
        <ShieldAlert className="h-3 w-3" />
        请勿脱离站内沟通或提前转账，见面验货后再完成交接。
      </div>

      <div onScroll={event => {
        const el = event.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
      }} className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(216,242,139,0.12),transparent_55%)] px-4 py-5">
        {groupedMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest-50 text-forest-600">
              <Sparkles className="h-6 w-6" />
            </span>
            <p className="mt-4 text-sm font-semibold text-ink">和 {counterpart.name} 打个招呼吧</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-ink-muted">
              可以先问问成色、配件，再约一个双方都方便的面交时间和地点。
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-3">
            {groupedMessages.map((message) => {
              if (message.type === "system") {
                return (
                  <div key={message.id} className="flex justify-center py-1">
                    <div className="max-w-[90%] rounded-2xl border border-forest-900/10 bg-paper/90 px-4 py-2.5 text-center text-[11px] leading-5 text-ink-muted shadow-sm">
                      <span className="mr-1 inline-flex items-center gap-1 font-semibold text-forest-700">
                        <Info className="h-3 w-3" /> 面交通知
                      </span>
                      {message.content}
                    </div>
                  </div>
                );
              }
              const mine = message.senderId === currentUserId;
              return (
                <div key={message.id} className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start")}>
                  {!mine ? <Avatar name={message.senderName ?? counterpart.name} size="sm" /> : null}
                  <div className={cn("max-w-[78%] space-y-1", mine && "items-end")}>
                    <div
                      className={cn(
                        "overflow-hidden rounded-2xl px-3.5 py-2.5 text-sm leading-6 shadow-sm",
                        mine
                          ? "rounded-br-md bg-forest-800 text-paper"
                          : "rounded-bl-md border border-forest-900/10 bg-paper text-ink",
                      )}
                    >
                      {message.type === "image" && message.imageUrl ? (
                        <a href={message.imageUrl} target="_blank" rel="noreferrer" className="block">
                          <img src={message.imageUrl} alt="聊天图片" className="max-h-64 max-w-full rounded-xl object-cover" />
                        </a>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                      )}
                    </div>
                    <p className={cn("px-1 text-[10px] text-ink-muted", mine && "text-right")}>
                      {new Date(message.createdAt).toLocaleString("zh-CN", {
                        month: "numeric",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <div className="border-t border-forest-900/10 bg-paper p-3">
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => sendImage(event.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-forest-900/12 bg-cream/70 text-ink-soft transition hover:border-forest-500 hover:text-forest-800 disabled:opacity-60"
            aria-label="发送图片"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          </button>
          <textarea
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                sendText();
              }
            }}
            rows={1}
            maxLength={1000}
            placeholder="问问成色、配件，或者约个面交时间…"
            className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-forest-900/12 bg-paper px-3.5 py-3 text-sm leading-5 outline-none transition placeholder:text-ink-muted/70 focus:border-forest-500 focus:ring-4 focus:ring-forest-500/10"
          />
          <button
            type="button"
            onClick={sendText}
            disabled={!text.trim() || sending}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-forest-800 text-paper transition hover:bg-forest-700 disabled:opacity-40"
            aria-label="发送消息"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-2xl px-1 text-[10px] text-ink-muted">
          Enter 发送 · Shift + Enter 换行 · 最多 1000 字
        </p>
      </div>
    </div>
  );
}