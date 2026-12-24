"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EyeOff, Pencil, RefreshCw, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function MyListingActions({
  listingId,
  status,
}: {
  listingId: string;
  status: "draft" | "active" | "reserved" | "sold" | "removed";
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function run(action: "publish" | "delist" | "restore" | "delete_draft", successText: string) {
    if (action === "delete_draft" && !window.confirm("确定删除这份草稿吗？删除后无法恢复。")) return;
    setPending(action);
    try {
      const response = await fetch(`/api/listings/${listingId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败");
      toast.success(successText);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {["draft", "active", "removed"].includes(status) ? (
        <Link
          href={`/sell/${listingId}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-forest-900/15 bg-paper px-3 text-xs font-medium text-ink transition hover:border-forest-600"
        >
          <Pencil className="h-3.5 w-3.5" /> 编辑
        </Link>
      ) : null}
      {status === "draft" ? (
        <Button size="sm" variant="lime" loading={pending === "publish"} onClick={() => run("publish", "闲置已发布")}>
          <Send className="h-3.5 w-3.5" /> 发布
        </Button>
      ) : null}
      {status === "draft" ? (
        <Button size="sm" variant="ghost" loading={pending === "delete_draft"} onClick={() => run("delete_draft", "草稿已删除")}>
          <Trash2 className="h-3.5 w-3.5" /> 删除
        </Button>
      ) : null}
      {status === "active" ? (
        <Button size="sm" variant="ghost" loading={pending === "delist"} onClick={() => run("delist", "已下架，可在“已下架”中恢复")}>
          <EyeOff className="h-3.5 w-3.5" /> 下架
        </Button>
      ) : null}
      {status === "removed" ? (
        <Button size="sm" variant="lime" loading={pending === "restore"} onClick={() => run("restore", "已重新上架")}>
          <RefreshCw className="h-3.5 w-3.5" /> 重新上架
        </Button>
      ) : null}
      {status === "reserved" ? (
        <span className="text-xs text-ink-muted">交易流程中，先去订单页处理</span>
      ) : null}
    </div>
  );
}