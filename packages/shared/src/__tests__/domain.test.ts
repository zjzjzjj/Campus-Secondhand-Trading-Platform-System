import { describe, expect, it } from "vitest";
import {
  canPerformOrderAction,
  canTransitionOrder,
  listingStatusForOrder,
  nextOrderStatus,
  shouldRevealHandoverCode,
} from "../state-machine";
import { canReserveListing, orderRoleForUser } from "../permissions";
import { formatPrice, maskSensitiveWords, pageRange, yuanToCents } from "../utils";
import { listingInputSchema, orderCreateSchema, registerSchema } from "../validation";

describe("order state machine", () => {
  it("allows the legal transitions only", () => {
    expect(canTransitionOrder("pending_seller", "confirmed")).toBe(true);
    expect(canTransitionOrder("pending_seller", "cancelled")).toBe(true);
    expect(canTransitionOrder("pending_seller", "completed")).toBe(false);
    expect(canTransitionOrder("confirmed", "completed")).toBe(true);
    expect(canTransitionOrder("completed", "cancelled")).toBe(false);
    expect(canTransitionOrder("cancelled", "confirmed")).toBe(false);
  });

  it("maps order status to listing status", () => {
    expect(listingStatusForOrder("pending_seller")).toBe("reserved");
    expect(listingStatusForOrder("confirmed")).toBe("reserved");
    expect(listingStatusForOrder("completed")).toBe("sold");
    expect(listingStatusForOrder("cancelled")).toBe("active");
    expect(listingStatusForOrder("expired")).toBe("active");
  });

  it("enforces buyer and seller permissions", () => {
    expect(canPerformOrderAction("pending_seller", "confirm", "seller")).toBe(true);
    expect(canPerformOrderAction("pending_seller", "confirm", "buyer")).toBe(false);
    expect(canPerformOrderAction("pending_seller", "cancel", "buyer")).toBe(true);
    expect(canPerformOrderAction("confirmed", "complete", "seller")).toBe(true);
    expect(canPerformOrderAction("confirmed", "complete", "buyer")).toBe(false);
    expect(canPerformOrderAction("completed", "review", "buyer")).toBe(true);
    expect(canPerformOrderAction("cancelled", "review", "seller")).toBe(false);
  });

  it("computes next statuses and hides handover code before confirmation", () => {
    expect(nextOrderStatus("pending_seller", "confirm")).toBe("confirmed");
    expect(nextOrderStatus("confirmed", "complete")).toBe("completed");
    expect(nextOrderStatus("confirmed", "cancel")).toBe("cancelled");
    expect(() => nextOrderStatus("completed", "cancel")).toThrow();
    expect(shouldRevealHandoverCode("pending_seller", "buyer")).toBe(false);
    expect(shouldRevealHandoverCode("confirmed", "buyer")).toBe(true);
  });
});

describe("permissions", () => {
  const verified = { id: "u1", verificationStatus: "verified" };
  it("prevents reserving own or unavailable listings", () => {
    expect(canReserveListing({ status: "active", sellerId: "u2" }, verified).ok).toBe(true);
    expect(canReserveListing({ status: "active", sellerId: "u1" }, verified).ok).toBe(false);
    expect(canReserveListing({ status: "reserved", sellerId: "u2" }, verified).ok).toBe(false);
    expect(
      canReserveListing({ status: "active", sellerId: "u2" }, { id: "u1", verificationStatus: "pending" }).ok,
    ).toBe(false);
  });

  it("identifies order roles", () => {
    expect(orderRoleForUser({ buyerId: "b", sellerId: "s" }, "b")).toBe("buyer");
    expect(orderRoleForUser({ buyerId: "b", sellerId: "s" }, "s")).toBe("seller");
    expect(orderRoleForUser({ buyerId: "b", sellerId: "s" }, "x")).toBeNull();
  });
});

describe("utilities", () => {
  it("formats prices in cents", () => {
    expect(yuanToCents(19.9)).toBe(1990);
    expect(formatPrice(1990)).toBe("¥19.90");
    expect(formatPrice(20000)).toBe("¥200");
  });

  it("masks sensitive words case-insensitively", () => {
    const result = maskSensitiveWords("不出代考，拒绝校园贷和校园贷", ["代考", "校园贷"]);
    expect(result.matched).toEqual(["代考", "校园贷"]);
    expect(result.text).not.toContain("代考");
    expect(result.text).not.toContain("校园贷");
  });

  it("builds bounded page ranges", () => {
    expect(pageRange(100, 5, 12)).toEqual([3, 4, 5, 6, 7]);
    expect(pageRange(10, 9, 12)).toEqual([1]);
  });
});

describe("validation", () => {
  it("rejects weak passwords and invalid emails", () => {
    expect(registerSchema.safeParse({ name: "小禾", email: "bad", code: "123456", password: "12345678" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "小禾", email: "a@b.com", code: "123456", password: "password" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "小禾", email: "a@b.com", code: "123456", password: "abc12345" }).success).toBe(true);
  });

  it("requires at least one image and valid price", () => {
    const base = {
      title: "九成新人体工学椅",
      description: "毕业整理宿舍，使用一年，功能完好，支持当面验货。",
      categoryId: 1,
      priceYuan: 199,
      condition: "like_new" as const,
      campusArea: "东校区",
      meetupSpot: "图书馆一楼大厅",
      imageUrls: ["/demo/chair.svg"],
    };
    expect(listingInputSchema.safeParse(base).success).toBe(true);
    expect(listingInputSchema.safeParse({ ...base, imageUrls: [] }).success).toBe(false);
    expect(listingInputSchema.safeParse({ ...base, priceYuan: -1 }).success).toBe(false);
  });

  it("requires future meetup time within two weeks", () => {
    const soon = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    expect(
      orderCreateSchema.safeParse({ listingId: "l1", meetupAt: soon, meetupSpot: "图书馆一楼大厅" }).success,
    ).toBe(true);
    const past = new Date(Date.now() - 3600 * 1000).toISOString();
    expect(
      orderCreateSchema.safeParse({ listingId: "l1", meetupAt: past, meetupSpot: "图书馆一楼大厅" }).success,
    ).toBe(false);
  });
});