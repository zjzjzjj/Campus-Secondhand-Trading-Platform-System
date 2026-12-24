"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Images, MapPin } from "lucide-react";
import { toast } from "sonner";
import { POST_CATEGORY_LABEL, formatPrice } from "@campus/shared";
import type { CommunityPostCard } from "@/lib/community";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { CommunityCategoryIcon, categoryToneClass } from "./category-icon";

export function PostCard({
  post,
  priority,
  className,
}: {
  post: CommunityPostCard;
  priority?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [liked, setLiked] = useState(post.isLiked);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [busy, setBusy] = useState(false);

  async function toggleLike() {
    if (busy) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((count) => Math.max(count + (next ? 1 : -1), 0));
    setBusy(true);
    try {
      const response = await fetch(`/api/community/posts/${post.id}/like`, {
        method: next ? "POST" : "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setLiked(!next);
        setLikeCount((count) => Math.max(count + (next ? -1 : 1), 0));
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败");
      setLikeCount(Number(json.data?.likeCount ?? likeCount));
    } catch (error) {
      setLiked(!next);
      setLikeCount((count) => Math.max(count + (next ? -1 : 1), 0));
      toast.error(error instanceof Error ? error.message : "操作失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  }

  const listing = post.listing;
  const listingLabel =
    listing?.status === "active"
      ? "在售"
      : listing?.status === "reserved"
        ? "已预约"
        : listing?.status === "sold"
          ? "已售出"
          : "";

  return (
    <article
      className={cn(
        "group mb-3 break-inside-avoid overflow-hidden rounded-[1.35rem] border border-forest-900/[0.08] bg-paper shadow-[0_2px_14px_-8px_rgba(21,36,29,0.22)] transition duration-300 hover:-translate-y-0.5 hover:border-forest-700/20 hover:shadow-lift hover:ring-1 hover:ring-forest-700/10 sm:mb-4",
        className,
      )}
    >
      <Link href={`/community/${post.id}`} className="block">
        <div
          className="media-shine relative w-full overflow-hidden bg-forest-50"
          style={{ aspectRatio: `${post.coverWidth} / ${post.coverHeight}` }}
        >
          {post.coverUrl ? (
            <img
              src={post.coverUrl}
              alt={post.title}
              width={post.coverWidth}
              height={post.coverHeight}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
            />
          ) : (
            <div className="paper-grid grid h-full w-full place-items-center text-xs text-ink-muted">暂无图片</div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-forest-950/20 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" aria-hidden />
          <span
            className={cn(
              "absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm",
              categoryToneClass(post.category),
            )}
          >
            <CommunityCategoryIcon category={post.category} className="h-3 w-3" />
            {POST_CATEGORY_LABEL[post.category] ?? post.category}
          </span>

          {post.imageCount > 1 ? (
            <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-forest-950/65 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
              <Images className="h-3 w-3" />
              {post.imageCount}
            </span>
          ) : null}

          {listing ? (
            <span className="absolute bottom-2.5 left-2.5 inline-flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full bg-forest-950/80 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm backdrop-blur">
              <span className="text-lime">{formatPrice(listing.priceCents)}</span>
              <span className="h-1 w-1 rounded-full bg-white/45" />
              <span className="truncate font-normal text-white/90">{listingLabel || "闲置"}</span>
            </span>
          ) : null}
        </div>

        <div className="px-3 pb-2 pt-2.5 sm:px-3.5">
          <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-[1.55] text-ink transition group-hover:text-forest-800 sm:text-sm">
            {post.title}
          </h3>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-2 px-3 pb-3 sm:px-3.5">
        <Link
          href={`/community/user/${post.author.id}`}
          className="flex min-w-0 items-center gap-1.5 text-[11px] text-ink-muted transition hover:text-forest-800"
        >
          <Avatar name={post.author.name} src={post.author.avatarUrl} size="xs" className="h-5 w-5 text-[9px]" />
          <span className="truncate font-medium text-ink-soft">{post.author.name}</span>
          {post.author.verificationStatus === "verified" ? (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" title="已校园认证" />
          ) : null}
        </Link>

        <div className="flex shrink-0 items-center gap-2 text-[11px] text-ink-muted">
          <span className="hidden items-center gap-0.5 sm:inline-flex">
            <MapPin className="h-3 w-3" />
            {post.campusArea}
          </span>
          <button
            type="button"
            onClick={toggleLike}
            aria-label={liked ? "取消点赞" : "点赞"}
            aria-pressed={liked}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-1.5 py-1 transition active:scale-95",
              liked ? "text-coral" : "text-ink-muted hover:text-coral",
            )}
          >
            <Heart
              className={cn("h-3.5 w-3.5", liked && "fill-current")}
              style={liked ? { animation: "heart-pop 0.35s ease" } : undefined}
            />
            <span className="tabular-nums">{likeCount}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function PostMasonry({
  posts,
  priorityCount = 4,
}: {
  posts: CommunityPostCard[];
  priorityCount?: number;
}) {
  return (
    <div className="columns-2 gap-3 sm:gap-4 md:columns-3 xl:columns-4">
      {posts.map((post, index) => (
        <PostCard key={post.id} post={post} priority={index < priorityCount} />
      ))}
    </div>
  );
}