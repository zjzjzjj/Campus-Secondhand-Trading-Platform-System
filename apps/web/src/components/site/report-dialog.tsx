"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { REPORT_REASONS } from "@campus/shared";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export function ReportDialog({
  targetType,
  targetId,
  label = "举报这条闲置",
  compact,
}: {
  targetType: "listing" | "user" | "message" | "post" | "comment";
  targetId: string;
  label?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("fake");
  const [detail, setDetail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, detail }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "举报提交失败");
      toast.success("举报已提交，管理员会尽快核实");
      setOpen(false);
      setDetail("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "举报提交失败";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? "inline-flex items-center gap-1.5 text-xs text-ink-muted transition hover:text-coral"
            : "inline-flex items-center gap-1.5 text-xs text-ink-muted underline decoration-forest-900/20 underline-offset-4 transition hover:text-coral"
        }
      >
        <Flag className="h-3.5 w-3.5" />
        {label}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="提交举报"
        description="请尽量描述清楚问题，管理员会核实并保护举报人隐私。"
        size="sm"
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="举报原因" required>
            <Select value={reason} onChange={(event) => setReason(event.target.value)}>
              {REPORT_REASONS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="补充说明" hint="选填，最多 300 字">
            <Textarea
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              placeholder="例如：描述与实物明显不符，或者价格异常要求提前转账。"
              maxLength={300}
            />
          </Field>
          {error ? <p className="rounded-xl bg-coral-soft px-3.5 py-2.5 text-xs text-[#a13820]">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>取消</Button>
            <Button type="submit" variant="danger" loading={loading}>提交举报</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}