import { describe, expect, it } from "vitest";
import {
  canEscalate,
  REFUND_WAIT_MS,
  canPerformOrderAction,
  canTransitionOrder,
  listingStatusForOrder,
  nextOrderStatus,
  shouldRevealHandoverCode,
} from "../state-machine";
import { canReserveListing, orderRoleForUser } from "../permissions";
import { decodePostCursor, encodePostCursor, formatPrice, maskSensitiveWords, pageRange, yuanToCents } from "../utils";
import {
  aiImageWriterSchema,
  aiSearchAdvisorSchema,
  listingInputSchema,
  orderCreateSchema,
  postCommentSchema,
  postInputSchema,
  purchaseOrderSchema,
  registerSchema,
  walletRechargeSchema,
  walletWithdrawSchema,
} from "../validation";
import {
  buildCategoryTree,
  flattenCategoryTree,
  getCategoryPath,
  getCategorySubtreeIds,
  isLeafCategory,
} from "../categories";

describe("order state machine", () => {
  it("keeps the listing locked until a refund or settlement", () => {
    expect(nextOrderStatus("balance_pending", "refund")).toBe("refunded");
    expect(nextOrderStatus("balance_pending", "confirm")).toBe("frozen");
    expect(nextOrderStatus("frozen", "receive")).toBe("completed");
    expect(nextOrderStatus("frozen", "request")).toBe("refund_pending");
    expect(nextOrderStatus("refund_pending", "withdraw")).toBe("frozen");
    expect(nextOrderStatus("refund_pending", "decline")).toBe("refund_rejected");
    expect(nextOrderStatus("refund_rejected", "approve")).toBe("refunded");
    expect(nextOrderStatus("disputed", "resolve_resume")).toBe("frozen");
    expect(nextOrderStatus("disputed", "resolve_refund")).toBe("refunded");
    expect(listingStatusForOrder("refunded")).toBe("active");
    for (const status of ["balance_pending", "refund_pending", "refund_rejected", "disputed"] as const) {
      expect(listingStatusForOrder(status)).toBe("sold");
      expect(canPerformOrderAction(status, "receive", "buyer")).toBe(false);
      expect(canPerformOrderAction(status, "cancel", "seller")).toBe(false);
    }
    expect(canPerformOrderAction("frozen", "refund", "buyer")).toBe(false);
    expect(canPerformOrderAction("disputed", "resolve_refund", "seller")).toBe(false);
    expect(canPerformOrderAction("disputed", "resolve_refund", "admin")).toBe(true);
    expect(canPerformOrderAction("refunded", "review", "buyer")).toBe(false);
    expect(canPerformOrderAction("paid", "refund", "buyer")).toBe(false);
  });

  it("allows escalation on rejection or after 48 hours", () => {
    expect(canEscalate("refund_pending", new Date(0), REFUND_WAIT_MS - 1)).toBe(false);
    expect(canEscalate("refund_pending", new Date(0), REFUND_WAIT_MS)).toBe(true);
    expect(canEscalate("refund_rejected", new Date(0), 1)).toBe(true);
    expect(canEscalate("frozen", new Date(0), REFUND_WAIT_MS)).toBe(false);
  });

  it("allows the legal transitions only", () => {
    expect(canTransitionOrder("pending_seller", "confirmed")).toBe(true);
    expect(canTransitionOrder("pending_seller", "cancelled")).toBe(true);
    expect(canTransitionOrder("pending_seller", "completed")).toBe(false);
    expect(canTransitionOrder("confirmed", "completed")).toBe(true);
    expect(canTransitionOrder("completed", "cancelled")).toBe(false);
    expect(canTransitionOrder("cancelled", "confirmed")).toBe(false);
    expect(canTransitionOrder("paid", "completed")).toBe(true);
    expect(canTransitionOrder("paid", "cancelled")).toBe(false);
  });

  it("maps order status to listing status", () => {
    expect(listingStatusForOrder("pending_seller")).toBe("reserved");
    expect(listingStatusForOrder("confirmed")).toBe("reserved");
    expect(listingStatusForOrder("paid")).toBe("sold");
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
    expect(canPerformOrderAction("paid", "receive", "buyer")).toBe(true);
    expect(canPerformOrderAction("paid", "receive", "seller")).toBe(false);
    expect(canPerformOrderAction("paid", "cancel", "buyer")).toBe(false);
  });

  it("computes next statuses and hides handover code before confirmation", () => {
    expect(nextOrderStatus("pending_seller", "confirm")).toBe("confirmed");
    expect(nextOrderStatus("confirmed", "complete")).toBe("completed");
    expect(nextOrderStatus("confirmed", "cancel")).toBe("cancelled");
    expect(nextOrderStatus("paid", "receive")).toBe("completed");
    expect(() => nextOrderStatus("paid", "cancel")).toThrow();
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

  it("encodes and decodes community feed cursors safely", () => {
    const cursor = { createdAt: 1798104206000, id: "post_abc-123" };
    const encoded = encodePostCursor(cursor);
    expect(decodePostCursor(encoded)).toEqual(cursor);
    expect(decodePostCursor(null)).toBeNull();
    expect(decodePostCursor("invalid")).toBeNull();
    expect(decodePostCursor("abc:post_1")).toBeNull();
    expect(decodePostCursor("1798104206000:../bad")).toBeNull();
  });
});

describe("community validation", () => {
  const base = {
    title: "期末周图书馆生存指南",
    content: "整理了一份期末周自习楼层和插座位置，祝大家都能顺利上岸。",
    category: "study" as const,
    campusArea: "东校区",
    listingId: null,
    images: [{ url: "/demo/community/study-desk.webp", width: 1200, height: 1600 }],
  };

  it("accepts a valid post and rejects invalid titles, content and images", () => {
    expect(postInputSchema.safeParse(base).success).toBe(true);
    expect(postInputSchema.safeParse({ ...base, title: "短" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...base, title: "很长".repeat(20) }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...base, content: "太短了" }).success).toBe(false);
    expect(postInputSchema.safeParse({ ...base, images: [] }).success).toBe(false);
    expect(
      postInputSchema.safeParse({
        ...base,
        images: Array.from({ length: 7 }, (_, index) => ({ url: `/demo/${index}.webp`, width: 100, height: 100 })),
      }).success,
    ).toBe(false);
  });

  it("normalizes empty listingId and validates comments", () => {
    const parsed = postInputSchema.parse({ ...base, listingId: "" });
    expect(parsed.listingId).toBeNull();
    expect(postCommentSchema.safeParse({ content: "同款书桌，已私信" }).success).toBe(true);
    expect(postCommentSchema.safeParse({ content: "   " }).success).toBe(false);
    expect(postCommentSchema.safeParse({ content: "字".repeat(301) }).success).toBe(false);
  });
});

describe("AI image writer validation", () => {
  it("accepts listing and post image generation inputs", () => {
    const listing = aiImageWriterSchema.safeParse({
      mode: "listing",
      imageUrls: ["/api/files/listings/2026/12/demo.webp"],
      extraPrompt: "带原装笔和保护壳",
    });
    expect(listing.success).toBe(true);
    const post = aiImageWriterSchema.safeParse({
      mode: "post",
      imageUrls: ["/demo/community/library-window.webp", "/demo/community/library-study.webp"],
    });
    expect(post.success).toBe(true);
  });

  it("rejects missing or excessive images and invalid modes", () => {
    expect(aiImageWriterSchema.safeParse({ mode: "listing", imageUrls: [] }).success).toBe(false);
    expect(aiImageWriterSchema.safeParse({ mode: "post", imageUrls: ["/a", "/b", "/c", "/d", "/e"] }).success).toBe(false);
    expect(aiImageWriterSchema.safeParse({ mode: "other", imageUrls: ["/demo/a.webp"] }).success).toBe(false);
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

  it("validates wallet recharge and AI advisor queries", () => {
    expect(walletRechargeSchema.safeParse({ amountYuan: 100 }).success).toBe(true);
    expect(walletRechargeSchema.safeParse({ amountYuan: 0.5 }).success).toBe(false);
    expect(walletRechargeSchema.safeParse({ amountYuan: 5001 }).success).toBe(false);
    expect(walletRechargeSchema.safeParse({ amountYuan: 10.999 }).success).toBe(false);
    expect(walletWithdrawSchema.safeParse({ amountYuan: 50 }).success).toBe(true);
    expect(walletWithdrawSchema.safeParse({ amountYuan: 0 }).success).toBe(false);
    expect(walletWithdrawSchema.safeParse({ amountYuan: 5001 }).success).toBe(false);
    expect(purchaseOrderSchema.safeParse({ listingId: "l_01" }).success).toBe(true);
    expect(purchaseOrderSchema.safeParse({ listingId: "" }).success).toBe(false);
    expect(aiSearchAdvisorSchema.safeParse({ query: "我是大三计算机专业的，准备考研" }).success).toBe(true);
    expect(aiSearchAdvisorSchema.safeParse({ query: "a" }).success).toBe(false);
  });
});

describe("category tree helpers", () => {
  const rows = [
    { id: 1, parentId: null, sortOrder: 1 },
    { id: 11, parentId: 1, sortOrder: 1 },
    { id: 12, parentId: 1, sortOrder: 2 },
    { id: 21, parentId: null, sortOrder: 2 },
    { id: 211, parentId: 11, sortOrder: 1 },
  ];

  it("builds tree and flattens with depth", () => {
    const tree = buildCategoryTree(rows);
    expect(tree.map((item) => item.id)).toEqual([1, 21]);
    expect(tree[0].children.map((item) => item.id)).toEqual([11, 12]);
    expect(flattenCategoryTree(tree).find((item) => item.id === 211)?.depth).toBe(2);
  });

  it("finds subtree ids, paths and leaves", () => {
    expect(getCategorySubtreeIds(rows, 1)).toEqual([1, 11, 12, 211]);
    expect(getCategorySubtreeIds(rows, 999)).toEqual([]);
    expect(getCategoryPath(rows, 211).map((item) => item.id)).toEqual([1, 11, 211]);
    expect(isLeafCategory(rows, 1)).toBe(false);
    expect(isLeafCategory(rows, 12)).toBe(true);
    expect(isLeafCategory(rows, 999)).toBe(false);
  });
});