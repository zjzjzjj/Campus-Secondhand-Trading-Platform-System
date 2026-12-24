"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function FollowButton({
  userId,
  initialFollowing,
  size = "sm",
  className,
}: {
  userId: string;
  initialFollowing: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    const next = !following;
    setBusy(true);
    try {
      const response = await fetch(`/api/community/users/${userId}/follow`, {
        method: next ? "POST" : "DELETE",
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败");
      setFollowing(next);
      toast.success(next ? "已关注，新笔记会出现在关注流" : "已取消关注");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={following}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border font-medium transition active:scale-[0.98] disabled:opacity-60",
        size === "sm" ? "h-8 px-3.5 text-xs" : "h-10 px-5 text-sm",
        following
          ? "border-forest-900/15 bg-paper text-ink-soft hover:border-coral/30 hover:bg-coral-soft hover:text-[#a13820]"
          : "border-transparent bg-forest-800 text-paper shadow-sm hover:bg-forest-700",
        className,
      )}
    >
      {following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
      {busy ? "处理中…" : following ? "已关注" : "关注"}
    </button>
  );
}