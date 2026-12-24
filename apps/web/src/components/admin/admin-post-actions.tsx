"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function AdminPostActions({ postId, status }: { postId: string; status: "published" | "hidden" }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function run(action: "hide" | "restore" | "delete") {
    const label = action === "hide" ? "隐藏笔记" : action === "restore" ? "恢复展示" : "彻底删除笔记";
    if (!window.confirm(`确定执行「${label}」吗？该操作会写入审计日志。`)) return;
    setBusy(action);
    try {
      const response = await fetch(`/api/admin/community/${postId}`, {
        method: action === "delete" ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: action === "delete" ? undefined : JSON.stringify({ action, note: "" }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败");
      toast.success(`已${label}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败，请稍后再试");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "published" ? (
        <Button type="button" size="sm" variant="outline" loading={busy === "hide"} disabled={Boolean(busy)} onClick={() => run("hide")}>
          <EyeOff className="h-3.5 w-3.5" /> 隐藏
        </Button>
      ) : (
        <Button type="button" size="sm" variant="primary" loading={busy === "restore"} disabled={Boolean(busy)} onClick={() => run("restore")}>
          <Eye className="h-3.5 w-3.5" /> 恢复
        </Button>
      )}
      <Button type="button" size="sm" variant="danger" loading={busy === "delete"} disabled={Boolean(busy)} onClick={() => run("delete")}>
        <Trash2 className="h-3.5 w-3.5" /> 删除
      </Button>
    </div>
  );
}