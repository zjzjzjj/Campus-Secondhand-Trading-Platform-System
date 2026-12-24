export type OrderStatus =
  | "pending_seller"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "expired";

export type OrderAction = "confirm" | "reject" | "cancel" | "complete" | "review";
export type OrderRole = "buyer" | "seller";

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_seller: ["confirmed", "cancelled", "expired"],
  confirmed: ["completed", "cancelled", "expired"],
  completed: [],
  cancelled: [],
  expired: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isActiveOrder(status: OrderStatus): boolean {
  return status === "pending_seller" || status === "confirmed";
}

export function isFinalOrder(status: OrderStatus): boolean {
  return !isActiveOrder(status);
}

/**
 * 面交订单推进后，商品应处于的状态。
 */
export function listingStatusForOrder(
  orderStatus: OrderStatus,
): "active" | "reserved" | "sold" {
  if (orderStatus === "pending_seller" || orderStatus === "confirmed") return "reserved";
  if (orderStatus === "completed") return "sold";
  return "active";
}

export function canPerformOrderAction(
  status: OrderStatus,
  action: OrderAction,
  role: OrderRole,
): boolean {
  switch (action) {
    case "confirm":
    case "reject":
      return role === "seller" && status === "pending_seller";
    case "cancel":
      return (role === "buyer" || role === "seller") && isActiveOrder(status);
    case "complete":
      return role === "seller" && status === "confirmed";
    case "review":
      return status === "completed";
    default:
      return false;
  }
}

export function nextOrderStatus(status: OrderStatus, action: OrderAction): OrderStatus {
  if (action === "confirm" && status === "pending_seller") return "confirmed";
  if ((action === "reject" || action === "cancel") && isActiveOrder(status)) return "cancelled";
  if (action === "complete" && status === "confirmed") return "completed";
  throw new Error(`无效的订单操作 ${action}，当前状态 ${status}`);
}

/**
 * 交接码只应让买卖双方在订单确认后看到。
 */
export function shouldRevealHandoverCode(
  status: OrderStatus,
  role: OrderRole,
): boolean {
  return status === "confirmed" && (role === "buyer" || role === "seller");
}

export function orderProgress(status: OrderStatus): number {
  if (status === "pending_seller") return 33;
  if (status === "confirmed") return 66;
  if (status === "completed") return 100;
  return 0;
}