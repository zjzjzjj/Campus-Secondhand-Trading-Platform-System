import type { OrderRole, OrderStatus } from "./state-machine";

export type ListingVisibility = "draft" | "active" | "reserved" | "sold" | "removed";

export function canViewListing(
  status: ListingVisibility,
  viewer: { isOwner: boolean; isAdmin: boolean },
): boolean {
  if (status === "draft" || status === "removed") {
    return viewer.isOwner || viewer.isAdmin;
  }
  return true;
}

export function canEditListing(
  status: ListingVisibility,
  viewer: { isOwner: boolean; isAdmin: boolean },
): boolean {
  if (!viewer.isOwner && !viewer.isAdmin) return false;
  return status !== "sold";
}

export function canReserveListing(
  listing: { status: ListingVisibility; sellerId: string },
  viewer: { id: string; verificationStatus: string } | null,
): { ok: boolean; reason?: string } {
  if (!viewer) return { ok: false, reason: "请先登录" };
  if (viewer.id === listing.sellerId) return { ok: false, reason: "不能预约自己发布的商品" };
  if (viewer.verificationStatus !== "verified") return { ok: false, reason: "完成校园认证后才能预约面交" };
  if (listing.status !== "active") return { ok: false, reason: "这件物品当前不可预约" };
  return { ok: true };
}

export function canChatListing(
  listing: { sellerId: string },
  viewer: { id: string } | null,
): { ok: boolean; reason?: string } {
  if (!viewer) return { ok: false, reason: "请先登录" };
  if (viewer.id === listing.sellerId) return { ok: false, reason: "不能和自己发起会话" };
  return { ok: true };
}

export function orderRoleForUser(
  order: { buyerId: string; sellerId: string },
  userId: string,
): OrderRole | null {
  if (order.buyerId === userId) return "buyer";
  if (order.sellerId === userId) return "seller";
  return null;
}

export function isOrderParticipant(
  order: { buyerId: string; sellerId: string },
  userId: string,
): boolean {
  return order.buyerId === userId || order.sellerId === userId;
}

export function statusTone(status: OrderStatus): "amber" | "green" | "neutral" | "red" {
  if (["pending_seller", "balance_pending", "refund_pending", "disputed"].includes(status)) return "amber";
  if (status === "confirmed" || status === "frozen" || status === "paid") return "green";
  if (status === "completed") return "neutral";
  return "red";
}