"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  listingId,
  initialFavorited,
  initialCount,
  variant = "icon",
  className,
}: {
  listingId: string;
  initialFavorited: boolean;
  initialCount?: number;
  variant?: "icon" | "button";
  className?: string;
}) {
  const [favorited, setFavorited] = useState(initialFavorited);
  const [count, setCount] = useState(initialCount ?? 0);
  const [animated, setAnimated] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => setFavorited(initialFavorited), [initialFavorited]);
  const router = useRouter();
  const pathname = usePathname();

  async function toggle(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch(`/api/listings/${listingId}/favorite`, { method: "POST" });
      const json = await response.json();
      if (response.status === 401) {
        toast.info("登录后才能收藏心仪的闲置");
        router.push(`/login?next=${encodeURIComponent(pathname || `/listings/${listingId}`)}`);
        return;
      }
      if (!response.ok || !json.ok) {
        toast.error(json.error ?? "操作失败，请重试");
        return;
      }
      setAnimated(json.data.favorited);
      setFavorited(json.data.favorited);
      setCount(json.data.count);
      toast.success(json.data.favorited ? "已加入收藏" : "已取消收藏");
      router.refresh();
    } catch {
      toast.error("网络不稳定，请稍后再试");
    } finally {
      setPending(false);
    }
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={favorited ? "取消收藏" : "收藏"}
        disabled={pending} aria-pressed={favorited}
        className={cn(
          "grid h-9 w-9 place-items-center rounded-full border border-white/70 bg-paper/90 text-ink-soft shadow-soft backdrop-blur transition hover:scale-105 hover:bg-paper",
          pending && "opacity-60",
          animated && "favorite-pulse",
          className,
        )}
      >
        <Heart className={cn("h-[17px] w-[17px] motion-safe:transition-transform", favorited && "fill-coral text-coral")} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-forest-900/20 bg-paper px-5 text-sm font-medium text-ink transition hover:border-forest-700 hover:bg-forest-50/50 active:scale-[0.98] disabled:opacity-60",
        className,
      )}
      aria-pressed={favorited}
    >
      <Heart className={cn("h-4 w-4", favorited && "fill-coral text-coral")} />
      {favorited ? "已收藏" : "收藏"}
      {count > 0 ? <span className="text-xs text-ink-muted">{count}</span> : null}
    </button>
  );
}