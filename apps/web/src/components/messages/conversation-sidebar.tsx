"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { relativeTime } from "@campus/shared";
import type { ConversationListItem } from "@/lib/chat";
import { cn, truncate } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";

export function ConversationSidebar({
  conversations,
  currentUserId,
}: {
  conversations: ConversationListItem[];
  currentUserId: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [keyword, setKeyword] = useState("");
  const activeId = pathname.startsWith("/messages/") ? pathname.split("/")[2] : null;

  useEffect(() => {
    let timer: number | null = null;
    const refresh = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => router.refresh(), 250);
    };
    window.addEventListener("campus:messages-refresh", refresh);
    const interval = window.setInterval(() => router.refresh(), 12000);
    return () => {
      window.removeEventListener("campus:messages-refresh", refresh);
      window.clearInterval(interval);
      if (timer) window.clearTimeout(timer);
    };
  }, [router]);

  const filtered = useMemo(() => {
    const value = keyword.trim().toLowerCase();
    if (!value) return conversations;
    return conversations.filter(
      (item) =>
        item.counterpartName.toLowerCase().includes(value) ||
        item.listingTitle.toLowerCase().includes(value) ||
        (item.lastMessagePreview ?? "").toLowerCase().includes(value),
    );
  }, [conversations, keyword]);

  const totalUnread = conversations.reduce((sum, item) => sum + item.unread, 0);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-forest-900/10 px-4 pb-3 pt-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-lg font-extrabold text-ink">
            消息
            {totalUnread > 0 ? (
              <span className="ml-2 rounded-full bg-coral px-2 py-0.5 text-[10px] font-bold text-white">{totalUnread} 条未读</span>
            ) : null}
          </h1>
          <span className="text-[11px] text-ink-muted">{conversations.length} 个会话</span>
        </div>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="搜索联系人或闲置"
            aria-label="搜索会话"
            className="h-9 w-full rounded-xl border border-forest-900/10 bg-cream/60 pl-9 pr-3 text-xs outline-none transition placeholder:text-ink-muted/70 focus:border-forest-500 focus:bg-white"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-medium text-ink-soft">{conversations.length === 0 ? "还没有会话" : "没有找到相关会话"}</p>
            <p className="mt-1.5 text-xs leading-5 text-ink-muted">
              {conversations.length === 0 ? "在商品详情页点击「聊一聊」，就可以直接和卖家沟通。" : "换个关键词试试看。"}
            </p>
            {conversations.length === 0 ? (
              <Link href="/listings" className="mt-4 inline-flex text-xs font-semibold text-forest-700 underline underline-offset-4">
                去逛闲置
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((item) => {
              const active = activeId === item.id;
              return (
                <Link
                  key={item.id}
                  href={`/messages/${item.id}`}
                  className={cn(
                    "flex gap-3 rounded-2xl p-3 transition",
                    active ? "bg-forest-800 text-paper shadow-sm" : "hover:bg-forest-50/80",
                  )}
                >
                  <div className="relative shrink-0">
                    <Avatar name={item.counterpartName} size="md" />
                    {item.counterpartVerified ? (
                      <span className={cn("absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full text-[8px] font-bold ring-2", active ? "bg-lime text-forest-950 ring-forest-800" : "bg-forest-600 text-white ring-paper")}>
                        ✓
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-sm font-semibold", active ? "text-white" : "text-ink")}>
                        {item.counterpartName}
                      </span>
                      <span className={cn("shrink-0 text-[10px]", active ? "text-forest-100/60" : "text-ink-muted")}>
                        {item.lastMessageAt ? relativeTime(item.lastMessageAt) : ""}
                      </span>
                    </div>
                    <p className={cn("mt-1 truncate text-xs", active ? "text-lime/85" : "text-forest-700")}>
                      {truncate(item.listingTitle, 18)}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className={cn("truncate text-xs", active ? "text-forest-50/70" : "text-ink-muted")}>
                        {item.lastMessagePreview || "开始聊聊这件闲置吧"}
                      </p>
                      {item.unread > 0 ? (
                        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-coral px-1.5 text-[10px] font-bold text-white">
                          {item.unread > 9 ? "9+" : item.unread}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <div className="border-t border-forest-900/10 px-4 py-2.5 text-[10px] text-ink-muted">
        会话与商品绑定 · 请勿脱离站内沟通转账
      </div>
    </div>
  );
}