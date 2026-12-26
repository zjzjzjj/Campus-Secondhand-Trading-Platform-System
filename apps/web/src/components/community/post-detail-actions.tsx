"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, Heart, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function PostDetailActions({
  postId,
  initialLiked,
  initialLikeCount,
  initialFavorited,
  initialFavoriteCount,
  commentCount,
}: {
  postId: string;
  initialLiked: boolean;
  initialLikeCount: number;
  initialFavorited: boolean;
  initialFavoriteCount: number;
  commentCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [favoriteCount, setFavoriteCount] = useState(initialFavoriteCount);
  const [busy, setBusy] = useState({like: false, favorite: false});

  async function toggle(kind: "like" | "favorite") {
    if (busy[kind]) return;
    const isLike = kind === "like";
    const wasActive = isLike ? liked : favorited;
    const next = !wasActive;
    const apply = (active: boolean) => {
      if (isLike) {
        setLiked(active);
        setLikeCount((count) => Math.max(count + (active ? 1 : -1), 0));
      } else {
        setFavorited(active);
        setFavoriteCount((count) => Math.max(count + (active ? 1 : -1), 0));
      }
    };
    apply(next);
    setBusy(state => ({ ...state, [kind]: true }));
    try {
      const response = await fetch(`/api/community/posts/${postId}/${kind}`, {
        method: next ? "POST" : "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        apply(wasActive);
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败");
      if (isLike) setLikeCount(Number(json.data?.likeCount ?? likeCount));
      else setFavoriteCount(Number(json.data?.favoriteCount ?? favoriteCount));
      if (!isLike) toast.success(next ? "已收藏这篇笔记" : "已取消收藏");
    } catch (error) {
      apply(wasActive);
      toast.error(error instanceof Error ? error.message : "操作失败，请稍后再试");
    } finally {
      setBusy(state => ({ ...state, [kind]: false }));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-y border-forest-900/10 py-3.5">
      <button
        type="button"
        onClick={() => void toggle("like")}
        aria-pressed={liked}
        disabled={busy.like}
        className={cn(
          "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition active:scale-[0.98]",
          liked
            ? "border-coral/30 bg-coral-soft text-[#b34930]"
            : "border-forest-900/10 bg-paper text-ink-soft hover:border-coral/30 hover:text-coral",
        )}
      >
        <Heart className={cn("h-4 w-4", liked && "fill-current")} />
        {liked ? "已赞" : "点赞"}
        <span className="tabular-nums">{likeCount}</span>
      </button>

      <button
        type="button"
        onClick={() => void toggle("favorite")}
        aria-pressed={favorited}
        disabled={busy.favorite}
        className={cn(
          "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition active:scale-[0.98]",
          favorited
            ? "border-forest-700/20 bg-lime-soft text-forest-900"
            : "border-forest-900/10 bg-paper text-ink-soft hover:border-forest-500/30 hover:text-forest-800",
        )}
      >
        <Bookmark className={cn("h-4 w-4", favorited && "fill-current")} />
        {favorited ? "已收藏" : "收藏"}
        <span className="tabular-nums">{favoriteCount}</span>
      </button>

      <a
        href="#comments"
        className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm text-ink-muted transition hover:bg-forest-50 hover:text-forest-800"
      >
        <MessageCircle className="h-4 w-4" />
        评论 <span className="tabular-nums">{commentCount}</span>
      </a>
    </div>
  );
}