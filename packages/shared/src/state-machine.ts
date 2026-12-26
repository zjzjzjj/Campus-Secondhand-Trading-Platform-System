export const BALANCE_OPEN = [
  "balance_pending", "frozen", "refund_pending", "refund_rejected", "disputed",
  "paid", // 旧版支付时已经结算，只允许确认收货
] as const;

export type OrderStatus = typeof BALANCE_OPEN[number] | "pending_seller" | "confirmed"
  | "completed" | "refunded" | "cancelled" | "expired";
export type OrderRole = "buyer" | "seller";

export const REFUND_WAIT_MS = 48 * 60 * 60 * 1000;
export function canEscalate(status: OrderStatus, requestedAt: Date | null, now = Date.now()) {
  return status === "refund_rejected" ||
    (status === "refund_pending" && !!requestedAt && now >= requestedAt.getTime() + REFUND_WAIT_MS);
}

const actions = {
  confirm: { pending_seller: "confirmed", balance_pending: "frozen" },
  reject: { pending_seller: "cancelled" },
  cancel: { pending_seller: "cancelled", confirmed: "cancelled" },
  complete: { confirmed: "completed" },
  receive: { paid: "completed", frozen: "completed" },
  refund: { balance_pending: "refunded" },
  request: { frozen: "refund_pending" },
  withdraw: { refund_pending: "frozen", refund_rejected: "frozen" },
  approve: { refund_pending: "refunded", refund_rejected: "refunded" },
  decline: { refund_pending: "refund_rejected" },
  escalate: { refund_pending: "disputed", refund_rejected: "disputed" },
  resolve_refund: { disputed: "refunded" },
  resolve_resume: { disputed: "frozen" },
  expire: { pending_seller: "expired", confirmed: "expired" },
  review: {},
} as const satisfies Record<string, Partial<Record<OrderStatus, OrderStatus>>>;

export type OrderAction = keyof typeof actions;
type Actor = OrderRole | "admin" | "system";
const roles: Record<OrderAction, Actor[]> = {
  confirm: ["seller"], reject: ["seller"], cancel: ["buyer", "seller"], complete: ["seller"],
  receive: ["buyer"], refund: ["buyer"], request: ["buyer"], withdraw: ["buyer"],
  approve: ["seller"], decline: ["seller"], escalate: ["buyer"],
  resolve_refund: ["admin"], resolve_resume: ["admin"], expire: ["system"], review: ["buyer", "seller"],
};

function destination(status: OrderStatus, action: OrderAction) {
  const transitions: Partial<Record<OrderStatus, OrderStatus>> = actions[action];
  return transitions[status];
}

export const ORDER_TRANSITIONS = Object.fromEntries(
  (["pending_seller", "confirmed", ...BALANCE_OPEN, "completed", "refunded", "cancelled", "expired"] as const)
    .map(status => [status, Array.from(new Set(Object.values(actions).flatMap(
      (map: Partial<Record<OrderStatus, OrderStatus>>) => map[status] ?? [],
    )))]),
) as Record<OrderStatus, OrderStatus[]>;

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isActiveOrder(status: OrderStatus): boolean {
  return ORDER_TRANSITIONS[status].length > 0;
}

export function isFinalOrder(status: OrderStatus): boolean {
  return !isActiveOrder(status);
}

export function listingStatusForOrder(status: OrderStatus): "active" | "reserved" | "sold" {
  if (status === "pending_seller" || status === "confirmed") return "reserved";
  return status === "completed" || isActiveOrder(status) ? "sold" : "active";
}

export function canPerformOrderAction(status: OrderStatus, action: OrderAction, role: Actor): boolean {
  if (!roles[action].includes(role)) return false;
  return action === "review" ? status === "completed" : !!destination(status, action);
}

export function nextOrderStatus(status: OrderStatus, action: OrderAction): OrderStatus {
  const next = destination(status, action);
  if (!next) throw new Error(`无效的订单操作 ${action}，当前状态 ${status}`);
  return next;
}

export function shouldRevealHandoverCode(status: OrderStatus, role: OrderRole): boolean {
  return status === "confirmed" && (role === "buyer" || role === "seller");
}

export function orderProgress(status: OrderStatus): number {
  if (status === "pending_seller" || status === "balance_pending") return 33;
  if (status === "confirmed") return 66;
  if (status === "completed") return 100;
  return isActiveOrder(status) ? 80 : 0;
}
