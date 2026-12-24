"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function PostOwnerActions({ postId }: { postId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    if (!window.confirm("确定删除这篇笔记吗？删除后评论和点赞记录将一并清除，无法恢复。")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/community/posts/${postId}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "删除失败");
      toast.success("笔记已删除");
      router.push("/community");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除失败，请稍后再试");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Link
        href={`/community/${postId}/edit`}
        className="inline-flex h-8 items-center gap-1 rounded-full border border-forest-900/10 bg-paper px-3 text-xs text-ink-soft transition hover:border-forest-500/30 hover:text-forest-800"
      >
        <Pencil className="h-3 w-3" /> 编辑
      </Link>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="inline-flex h-8 items-center gap-1 rounded-full border border-transparent px-2.5 text-xs text-ink-muted transition hover:bg-coral-soft hover:text-[#a13820] disabled:opacity-50"
      >
        <Trash2 className="h-3 w-3" /> {busy ? "删除中…" : "删除"}
      </button>
    </div>
  );
}