"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ReportActions({ reportId, targetType }: { reportId: string; targetType: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const takedownLabel =
    targetType === "listing"
      ? "下架商品"
      : targetType === "post"
        ? "隐藏笔记"
        : targetType === "comment"
          ? "隐藏评论"
          : "隐藏内容";

  async function run(action: "takedown" | "ban" | "dismiss") {
    const label = action === "takedown" ? takedownLabel : action === "ban" ? "封禁相关账号" : "驳回举报";
    if (!window.confirm(`确定执行「${label}」吗？该操作会写入审计日志。`)) return;
    setBusy(action);
    try {
      const response = await fetch(`/api/admin/reports/${reportId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "处理失败");
      toast.success(`已${label}`);
      setNote("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "处理失败");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-2xl border border-forest-900/10 bg-cream/60 p-3.5">
      <p className="text-xs font-semibold text-ink">处理举报</p>
      <Input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="处理说明（选填，会写进结果通知）"
        maxLength={200}
        className="mt-2 h-9 bg-paper text-xs"
      />
      <div className="mt-2.5 flex flex-wrap gap-2">
        {["listing", "post", "comment"].includes(targetType) ? (
          <Button type="button" size="sm" variant="danger" loading={busy === "takedown"} disabled={Boolean(busy)} onClick={() => run("takedown")}>
            {takedownLabel}并结案
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="primary" loading={busy === "ban"} disabled={Boolean(busy)} onClick={() => run("ban")}>
          {targetType === "listing" ? "下架并封禁卖家" : targetType === "post" || targetType === "comment" ? "封禁作者账号" : "封禁相关账号"}
        </Button>
        <Button type="button" size="sm" variant="outline" loading={busy === "dismiss"} disabled={Boolean(busy)} onClick={() => run("dismiss")}>
          驳回举报
        </Button>
      </div>
    </div>
  );
}