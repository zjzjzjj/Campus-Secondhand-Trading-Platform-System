import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import {
  conversations,
  getDb,
  listings,
  meetupOrders,
  reviews,
  users,
  type Conversation,
  type MeetupOrder,
} from "@campus/db";
import {
  cnDate,
  canPerformOrderAction,
  canReserveListing,
  generateHandoverCode,
  nextOrderStatus,
  orderRoleForUser,
  type OrderStatus,
} from "@campus/shared";
import { AppError } from "./api";
import { appendMessage, ensureConversation, type MessageDTO } from "./chat";
import { notify } from "./notifications";
import { emitToUser } from "./realtime";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export async function expireStaleOrders() {
  const db = getDb();
  const now = new Date();
  const [result] = await db
    .update(meetupOrders)
    .set({ status: "expired", cancelReason: "超时未确认或未完成，系统自动关闭", updatedAt: now })
    .where(and(inArray(meetupOrders.status, ["pending_seller", "confirmed"]), lt(meetupOrders.expiresAt, now)));
  const affected = (result as unknown as { affectedRows?: number })?.affectedRows ?? 0;
  if (affected > 0) {
    await db
      .update(listings)
      .set({ status: "active", updatedAt: now })
      .where(
        and(
          eq(listings.status, "reserved"),
          sql`not exists (select 1 from meetup_orders mo where mo.listing_id = ${listings.id} and mo.status in ('pending_seller', 'confirmed'))`,
        ),
      );
  }
  return affected;
}

type Effect = {
  orderId: string;
  participantIds: string[];
  conversation: Conversation;
  message: MessageDTO;
  notifications: Array<{ userId: string; type: string; title: string; body: string }>;
};

async function dispatchEffect(effect: Effect) {
  await Promise.all([
    ...effect.notifications.map((item) => notify({ ...item, link: "/orders" })),
    ...effect.participantIds.flatMap((userId) => [
      emitToUser(userId, "order:updated", { orderId: effect.orderId }),
      emitToUser(userId, "message:new", {
        conversationId: effect.conversation.id,
        message: effect.message,
      }),
    ]),
  ]);
}

export async function createMeetupOrder(
  user: { id: string; name: string; verificationStatus: string; status?: string },
  input: { listingId: string; meetupAt: string; meetupSpot: string; note?: string },
) {
  if (user.status === "banned") throw new AppError("账号已被限制，无法发起面交", 403);
  if (user.verificationStatus !== "verified") throw new AppError("完成校园认证后才能发起面交", 403);
  await expireStaleOrders();

  const meetupAt = new Date(input.meetupAt);
  const now = new Date();
  const db = getDb();

  const outcome = await db.transaction(async (tx) => {
    const listingRows = await tx
      .select()
      .from(listings)
      .where(eq(listings.id, input.listingId))
      .for("update");
    const listing = listingRows[0];
    if (!listing) throw new AppError("商品不存在", 404);
    const permission = canReserveListing(
      { status: listing.status, sellerId: listing.sellerId },
      { id: user.id, verificationStatus: user.verificationStatus },
    );
    if (!permission.ok) throw new AppError(permission.reason ?? "无法预约", 409);

    const activeOrders = await tx
      .select({ id: meetupOrders.id })
      .from(meetupOrders)
      .where(
        and(
          eq(meetupOrders.listingId, listing.id),
          inArray(meetupOrders.status, ["pending_seller", "confirmed"]),
        ),
      )
      .limit(1);
    if (activeOrders[0]) throw new AppError("这件物品已被其他同学预约", 409);

    const orderId = randomUUID();
    const handoverCode = generateHandoverCode(randomInt);
    const expiresAt = new Date(now.getTime() + 12 * HOUR);
    await tx.insert(meetupOrders).values({
      id: orderId,
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
      status: "pending_seller",
      meetupAt,
      meetupSpot: input.meetupSpot,
      note: input.note ?? "",
      handoverCode,
      expiresAt,
    });
    await tx.update(listings).set({ status: "reserved" }).where(eq(listings.id, listing.id));

    const conversation = await ensureConversation(tx, {
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
    });
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content: `${user.name} 申请面交「${listing.title}」，约定时间 ${cnDate(meetupAt)}，地点 ${input.meetupSpot}。等待卖家确认。`,
      senderName: user.name,
    });
    return { orderId, listingTitle: listing.title, sellerId: listing.sellerId, conversation, message };
  });

  await dispatchEffect({
    orderId: outcome.orderId,
    participantIds: [user.id, outcome.sellerId],
    conversation: outcome.conversation,
    message: outcome.message,
    notifications: [
      {
        userId: outcome.sellerId,
        type: "order",
        title: "新的面交申请",
        body: `${user.name} 想预约「${outcome.listingTitle}」，请及时确认。`,
      },
    ],
  });
  return outcome.orderId;
}

type LockedOrder = { order: MeetupOrder; listingTitle: string; conversation: Conversation };

async function lockOrderAndConversation(tx: any, orderId: string, userId: string): Promise<LockedOrder> {
  const orderRows = await tx.select().from(meetupOrders).where(eq(meetupOrders.id, orderId)).for("update");
  const order = orderRows[0] as MeetupOrder | undefined;
  if (!order) throw new AppError("面交订单不存在", 404);
  if (order.buyerId !== userId && order.sellerId !== userId) throw new AppError("无权操作该订单", 403);
  const listingRows = await tx
    .select({ title: listings.title })
    .from(listings)
    .where(eq(listings.id, order.listingId))
    .limit(1);
  const conversation = await ensureConversation(tx, {
    listingId: order.listingId,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
  });
  return { order, listingTitle: listingRows[0]?.title ?? "闲置物品", conversation };
}

export async function confirmMeetupOrder(user: { id: string; name: string }, orderId: string) {
  await expireStaleOrders();
  const outcome = await getDb().transaction(async (tx) => {
    const { order, listingTitle, conversation } = await lockOrderAndConversation(tx, orderId, user.id);
    const role = orderRoleForUser(order, user.id);
    if (!role || !canPerformOrderAction(order.status as OrderStatus, "confirm", role)) {
      throw new AppError("当前订单无法确认，可能已超时或被处理", 409);
    }
    const status = nextOrderStatus(order.status as OrderStatus, "confirm");
    const now = new Date();
    const expiresAt = new Date(Math.max(now.getTime(), order.meetupAt.getTime()) + DAY);
    await tx
      .update(meetupOrders)
      .set({ status, confirmedAt: now, expiresAt })
      .where(and(eq(meetupOrders.id, orderId), eq(meetupOrders.status, "pending_seller")));
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content: `卖家已确认面交「${listingTitle}」，请于 ${cnDate(order.meetupAt)} 前往 ${order.meetupSpot}。交接码已生成，验货后由卖家核验。`,
      senderName: user.name,
    });
    return { order, listingTitle, conversation, message };
  });

  await dispatchEffect({
    orderId,
    participantIds: [outcome.order.buyerId, outcome.order.sellerId],
    conversation: outcome.conversation,
    message: outcome.message,
    notifications: [
      {
        userId: outcome.order.buyerId,
        type: "order",
        title: "卖家已确认面交",
        body: `「${outcome.listingTitle}」已确认，请按约定时间前往${outcome.order.meetupSpot}。`,
      },
    ],
  });
}

async function closeActiveOrder(
  user: { id: string; name: string },
  orderId: string,
  action: "reject" | "cancel",
  reason?: string,
) {
  await expireStaleOrders();
  const outcome = await getDb().transaction(async (tx) => {
    const { order, listingTitle, conversation } = await lockOrderAndConversation(tx, orderId, user.id);
    const role = orderRoleForUser(order, user.id);
    if (!role || !canPerformOrderAction(order.status as OrderStatus, action, role)) {
      throw new AppError("当前订单无法执行该操作", 409);
    }
    const next = nextOrderStatus(order.status as OrderStatus, action);
    const now = new Date();
    const cancelReason =
      reason?.trim() ||
      (action === "reject" ? "卖家婉拒了这次面交申请" : `${user.name} 取消了这次面交`);
    await tx
      .update(meetupOrders)
      .set({ status: next, cancelReason, cancelledBy: user.id, updatedAt: now })
      .where(and(eq(meetupOrders.id, orderId), eq(meetupOrders.status, order.status)));
    await tx.update(listings).set({ status: "active" }).where(eq(listings.id, order.listingId));
    const content =
      action === "reject"
        ? `卖家婉拒了这次面交申请，「${listingTitle}」已重新上架。`
        : `${user.name} 取消了面交，「${listingTitle}」已重新上架，可以重新发起预约。`;
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content,
      senderName: user.name,
    });
    return { order, listingTitle, conversation, message, cancelReason };
  });

  const recipientId = outcome.order.buyerId === user.id ? outcome.order.sellerId : outcome.order.buyerId;
  await dispatchEffect({
    orderId,
    participantIds: [outcome.order.buyerId, outcome.order.sellerId],
    conversation: outcome.conversation,
    message: outcome.message,
    notifications: [
      {
        userId: recipientId,
        type: "order",
        title: action === "reject" ? "面交申请被婉拒" : "面交已取消",
        body: `「${outcome.listingTitle}」${outcome.cancelReason}。`,
      },
    ],
  });
}

export async function rejectMeetupOrder(user: { id: string; name: string }, orderId: string) {
  return closeActiveOrder(user, orderId, "reject");
}

export async function cancelMeetupOrder(
  user: { id: string; name: string },
  orderId: string,
  reason?: string,
) {
  return closeActiveOrder(user, orderId, "cancel", reason);
}

export async function completeMeetupOrder(
  user: { id: string; name: string },
  orderId: string,
  code: string,
) {
  await expireStaleOrders();
  const outcome = await getDb().transaction(async (tx) => {
    const { order, listingTitle, conversation } = await lockOrderAndConversation(tx, orderId, user.id);
    const role = orderRoleForUser(order, user.id);
    if (!role || !canPerformOrderAction(order.status as OrderStatus, "complete", role)) {
      throw new AppError("只有卖家可以在待面交订单中核验交接码", 403);
    }
    if (order.handoverCode !== code.trim()) {
      throw new AppError("交接码不正确，请让买家当面出示交接码", 422);
    }
    const now = new Date();
    const status = nextOrderStatus(order.status as OrderStatus, "complete");
    await tx
      .update(meetupOrders)
      .set({ status, completedAt: now })
      .where(and(eq(meetupOrders.id, orderId), eq(meetupOrders.status, "confirmed")));
    await tx
      .update(listings)
      .set({ status: "sold", soldAt: now })
      .where(eq(listings.id, order.listingId));
    await tx
      .update(users)
      .set({ creditScore: sql`least(${users.creditScore} + 1, 120)` })
      .where(eq(users.id, order.sellerId));
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content: `「${listingTitle}」已完成面交，感谢你们让闲置继续发光。双方现在可以互相评价。`,
      senderName: user.name,
    });
    return { order, listingTitle, conversation, message };
  });

  await dispatchEffect({
    orderId,
    participantIds: [outcome.order.buyerId, outcome.order.sellerId],
    conversation: outcome.conversation,
    message: outcome.message,
    notifications: [
      {
        userId: outcome.order.buyerId,
        type: "order",
        title: "面交已完成",
        body: `「${outcome.listingTitle}」交易完成，快去评价一下这次体验吧。`,
      },
    ],
  });
}

export async function reviewMeetupOrder(
  user: { id: string; name: string },
  orderId: string,
  input: { rating: number; content?: string },
) {
  const outcome = await getDb().transaction(async (tx) => {
    const orderRows = await tx.select().from(meetupOrders).where(eq(meetupOrders.id, orderId)).limit(1);
    const order = orderRows[0] as MeetupOrder | undefined;
    if (!order) throw new AppError("面交订单不存在", 404);
    if (order.buyerId !== user.id && order.sellerId !== user.id) throw new AppError("无权评价该订单", 403);
    if (order.status !== "completed") throw new AppError("面交完成后才能评价", 409);
    const existing = await tx
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.orderId, orderId), eq(reviews.reviewerId, user.id)))
      .limit(1);
    if (existing[0]) throw new AppError("你已经评价过这次交易", 409);
    const revieweeId = order.buyerId === user.id ? order.sellerId : order.buyerId;
    await tx.insert(reviews).values({
      id: randomUUID(),
      orderId,
      reviewerId: user.id,
      revieweeId,
      rating: input.rating,
      content: input.content?.trim() || "",
    });
    const listingRows = await tx
      .select({ title: listings.title })
      .from(listings)
      .where(eq(listings.id, order.listingId))
      .limit(1);
    return { revieweeId, listingTitle: listingRows[0]?.title ?? "闲置物品" };
  });

  await notify({
    userId: outcome.revieweeId,
    type: "review",
    title: "你收到一条新评价",
    body: `${user.name} 评价了「${outcome.listingTitle}」：${input.rating} 星${input.content ? `，${input.content}` : ""}`,
    link: "/me",
  });
}

import { getReputationsForUsers } from "./reputation";

export type OrderListDTO = {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage: string | null;
  priceCents: number;
  status: OrderStatus;
  role: "buyer" | "seller";
  meetupAt: string;
  meetupSpot: string;
  note: string;
  cancelReason: string | null;
  handoverCode: string | null;
  expiresAt: string;
  createdAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  myReviewed: boolean;
  counterpartId: string;
  counterpartName: string;
  counterpartRating: number;
  counterpartReviewCount: number;
  counterpartReview: { rating: number; content: string } | null;
  myReview: { rating: number; content: string } | null;
};

export async function getOrdersForUser(userId: string): Promise<OrderListDTO[]> {
  await expireStaleOrders();
  const db = getDb();
  const rows = await db
    .select({
      order: meetupOrders,
      listingTitle: listings.title,
      listingImage: sql<string | null>`(select url from listing_images li where li.listing_id = ${listings.id} order by li.sort_order asc limit 1)`,
      priceCents: listings.priceCents,
    })
    .from(meetupOrders)
    .innerJoin(listings, eq(meetupOrders.listingId, listings.id))
    .where(or(eq(meetupOrders.buyerId, userId), eq(meetupOrders.sellerId, userId)))
    .orderBy(desc(meetupOrders.createdAt));

  if (rows.length === 0) return [];
  const orderIds = rows.map((row) => row.order.id);
  const userIds = Array.from(
    new Set(rows.flatMap((row) => [row.order.buyerId, row.order.sellerId])),
  );
  const [userRows, reviewRows, reputationMap] = await Promise.all([
    db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, userIds)),
    db
      .select({
        orderId: reviews.orderId,
        reviewerId: reviews.reviewerId,
        revieweeId: reviews.revieweeId,
        rating: reviews.rating,
        content: reviews.content,
      })
      .from(reviews)
      .where(inArray(reviews.orderId, orderIds)),
    getReputationsForUsers(userIds),
  ]);
  const names = new Map(userRows.map((row) => [row.id, row.name]));
  const userReviewMap = new Map(
    reviewRows.filter((r) => r.reviewerId === userId).map((r) => [r.orderId, r]),
  );
  const counterpartReviewMap = new Map(
    reviewRows.filter((r) => r.reviewerId !== userId).map((r) => [r.orderId, r]),
  );

  return rows.map(({ order, listingTitle, listingImage, priceCents }) => {
    const role = order.buyerId === userId ? ("buyer" as const) : ("seller" as const);
    const counterpartId = role === "buyer" ? order.sellerId : order.buyerId;
    const myReview = userReviewMap.get(order.id);
    const counterpartReview = counterpartReviewMap.get(order.id);
    const reputation = reputationMap.get(counterpartId);
    const counterpartRep = role === "buyer" ? reputation?.seller : reputation?.buyer;
    const status = order.status as OrderStatus;
    return {
      id: order.id,
      listingId: order.listingId,
      listingTitle,
      listingImage,
      priceCents,
      status,
      role,
      meetupAt: order.meetupAt.toISOString(),
      meetupSpot: order.meetupSpot,
      note: order.note ?? "",
      cancelReason: order.cancelReason,
      handoverCode: status === "confirmed" && role === "buyer" ? order.handoverCode : null,
      expiresAt: order.expiresAt.toISOString(),
      createdAt: order.createdAt.toISOString(),
      confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
      completedAt: order.completedAt ? order.completedAt.toISOString() : null,
      buyerId: order.buyerId,
      buyerName: names.get(order.buyerId) ?? "买家",
      sellerId: order.sellerId,
      sellerName: names.get(order.sellerId) ?? "卖家",
      myReviewed: Boolean(myReview),
      counterpartId,
      counterpartName: names.get(counterpartId) ?? "对方",
      counterpartRating: counterpartRep?.rating ?? 0,
      counterpartReviewCount: counterpartRep?.count ?? 0,
      counterpartReview: counterpartReview
        ? { rating: counterpartReview.rating, content: counterpartReview.content ?? "" }
        : null,
      myReview: myReview ? { rating: myReview.rating, content: myReview.content ?? "" } : null,
    };
  });
}