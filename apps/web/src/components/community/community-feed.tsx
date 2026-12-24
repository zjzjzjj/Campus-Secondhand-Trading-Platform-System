"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, PenLine, RefreshCw, Sparkles } from "lucide-react";
import type { CommunityPostCard } from "@/lib/community";
import { Button, ButtonLink } from "@/components/ui/button";
import { PostCard } from "./post-card";

type FeedResponse = {
  ok: boolean;
  data?: { items: CommunityPostCard[]; nextCursor: string | null; hasMore: boolean };
  error?: string;
};

export function CommunityFeed({
  initialItems,
  initialCursor,
  initialHasMore,
  tab,
  category,
  q,
  isLoggedIn,
}: {
  initialItems: CommunityPostCard[];
  initialCursor: string | null;
  initialHasMore: boolean;
  tab: "discover" | "following";
  category: string;
  q: string;
  isLoggedIn: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [nextCursor, setNextCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  const loadMore = useCallback(async () => {
    if (busyRef.current || !hasMore || !nextCursor) return;
    busyRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ tab, limit: "12", cursor: nextCursor });
      if (category) params.set("category", category);
      if (q) params.set("q", q);
      const response = await fetch(`/api/community/posts?${params.toString()}`);
      const json = (await response.json().catch(() => ({}))) as FeedResponse;
      if (!response.ok || !json.ok || !json.data) throw new Error(json.error ?? "加载失败");
      const incoming = json.data.items;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...incoming.filter((item) => !seen.has(item.id))];
      });
      setNextCursor(json.data.nextCursor);
      setHasMore(json.data.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败，请重试");
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  }, [category, hasMore, nextCursor, q, tab]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore]);

  if (items.length === 0) {
    const filtered = Boolean(category || q);
    return (
      <div className="surface mx-auto mt-6 flex max-w-xl flex-col items-center px-6 py-14 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-700">
          {tab === "following" ? <Sparkles className="h-7 w-7" /> : <PenLine className="h-7 w-7" />}
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-ink">
          {tab === "following"
            ? "关注流里还没有新笔记"
            : filtered
              ? "没有找到相关笔记"
              : "校园圈还没有笔记"}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
          {tab === "following"
            ? isLoggedIn
              ? "去发现页逛逛，关注几位喜欢的同学，他们的新笔记会出现在这里。"
              : "登录后可以关注同学，查看他们的最新笔记。"
            : filtered
              ? "换个关键词或分类试试，也可以成为第一个分享这个主题的人。"
              : "分享一段学习经验、一次食堂探店，或者晒出你正在出售的闲置。"}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {tab === "following" ? (
            <ButtonLink href="/community" variant="primary" size="md">
              去发现页逛逛
            </ButtonLink>
          ) : (
            <ButtonLink href={isLoggedIn ? "/community/new" : "/login?next=/community/new"} variant="primary" size="md">
              发布第一条笔记
            </ButtonLink>
          )}
          {filtered ? (
            <ButtonLink href={`/community${tab === "following" ? "?tab=following" : ""}`} variant="outline" size="md">
              清空筛选
            </ButtonLink>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="columns-2 gap-3 pt-4 sm:gap-4 sm:pt-5 md:columns-3 xl:columns-4">
        {items.map((post, index) => (
          <PostCard key={post.id} post={post} priority={index < 4} />
        ))}
      </div>

      <div ref={sentinelRef} className="flex min-h-16 items-center justify-center py-5 text-center">
        {loading ? (
          <span className="inline-flex items-center gap-2 text-xs text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载更多校园新鲜事…
          </span>
        ) : error ? (
          <Button type="button" variant="outline" size="sm" onClick={() => void loadMore()}>
            <RefreshCw className="h-3.5 w-3.5" /> {error}，点击重试
          </Button>
        ) : hasMore ? (
          <button
            type="button"
            onClick={() => void loadMore()}
            className="rounded-full px-4 py-2 text-xs text-ink-muted transition hover:bg-paper hover:text-forest-800"
          >
            继续下滑，发现更多
          </button>
        ) : (
          <p className="text-xs text-ink-muted">
            已经刷到底啦 ·{" "}
            <Link href={isLoggedIn ? "/community/new" : "/login?next=/community/new"} className="font-medium text-forest-700 underline underline-offset-4">
              发布一条自己的笔记
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}