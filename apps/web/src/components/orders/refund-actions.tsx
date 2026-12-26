"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { REFUND_WAIT_MS, canPerformOrderAction, formatPrice, type OrderStatus, type OrderRole } from "@campus/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

const labels = {
  refund: "直接退款", request: "申请退款", approve: "同意退款", decline: "拒绝退款",
  withdraw: "撤回申请", escalate: "申请客服介入", resolve_refund: "裁定全额退款", resolve_resume: "驳回并恢复待收货",
};
type Action = keyof typeof labels;

export function RefundActions({ id, status, role, requestedAt, amount }: {
  id: string; status: OrderStatus; role: OrderRole | "admin"; requestedAt: string | null; amount: number;
}) {
  const router = useRouter();
  const [selected, select] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [due, setDue] = useState(false);
  const deadline = requestedAt ? Date.parse(requestedAt) + REFUND_WAIT_MS : 0;
  useEffect(() => {
    if (status !== "refund_pending" || !deadline) return;
    const timer = setTimeout(() => setDue(true), Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [deadline, status]);

  const actions = (Object.keys(labels) as Action[]).filter(action => canPerformOrderAction(status, action, role));
  if (!actions.length) return null;
  const needsReason = selected === "request" || selected === "decline" || role === "admin";
  const returnsMoney = selected === "refund" || selected === "approve" || selected === "resolve_refund";
  async function submit() {
    setBusy(true);
    try {
      const response = await fetch(`/api/orders/${id}/refund`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: selected, reason: needsReason ? reason.trim() : undefined, requestedAt: requestedAt ?? undefined }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error ?? "操作失败");
      toast.success(returnsMoney ? "已全额退回买家余额" : "订单已更新");
      select(null);
      setReason("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "请稍后重试");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  if (!selected) return (
    <div className="grid gap-2">
      {actions.map(action => (
        <Button key={action} variant={action === "approve" ? "primary" : "outline"}
          disabled={action === "escalate" && status === "refund_pending" && !due}
          onClick={() => select(action)}>{labels[action]}</Button>
      ))}
      {status === "refund_pending" && role === "buyer" && !due && (
        <p className="text-xs leading-5 text-ink-muted">卖家拒绝或至 {new Date(deadline).toLocaleString("zh-CN")} 未处理，可申请客服介入。</p>
      )}
    </div>
  );

  return (
    <div className="grid gap-2 rounded-xl bg-paper p-3 text-xs leading-5">
      <strong>{labels[selected]} · {formatPrice(amount)}</strong>
      <p>{returnsMoney
        ? "确认后立即全额退回买家余额，无法撤销。若已交付，请先确认退货交接完成。"
        : selected === "escalate" ? "客服将查看本次交易的站内消息。请在聊天中补充凭证，处理期间款项继续冻结。"
        : selected === "request" ? "提交后等待卖家同意。若已收到商品，请先协商退货。"
        : selected === "decline" ? "买家可继续协商或申请客服介入，款项仍将冻结。"
        : "恢复待收货，买家确认收货后才向卖家结算。"}</p>
      {needsReason && <Textarea aria-label="处理原因" placeholder="请填写原因（最多 200 字）" maxLength={200}
        value={reason} onChange={e => setReason(e.target.value)} />}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={busy} disabled={needsReason && !reason.trim()} onClick={submit}>确认提交</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => { select(null); setReason(""); }}>取消</Button>
      </div>
    </div>
  );
}
