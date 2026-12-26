import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import {
  auditLogs,
  balanceTransactions,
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
  BALANCE_OPEN,
  canEscalate,
  cnDate,
  canPerformOrderAction,
  canReserveListing,
  formatPrice,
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
    ...effect.notifications.map((item) => notify({ ...item, link: `/orders#order-${effect.orderId}` })),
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
          inArray(meetupOrders.status, ["pending_seller", "confirmed", ...BALANCE_OPEN]),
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

/**
 * 余额直购：同一个事务里完成买家扣款、支付流水、订单创建与商品下架。
 * 任一环节失败（余额不足、商品已被买走、并发冲突等）都会整体回滚。
 */
export async function purchaseListing(
  user: { id: string; name: string; verificationStatus: string; status?: string },
  input: { listingId: string; note?: string },
) {
  if (user.status === "banned") throw new AppError("账号已被限制，无法购买", 403);
  if (user.verificationStatus !== "verified") throw new AppError("完成校园认证后才能使用余额购买", 403);
  await expireStaleOrders();

  const outcome = await getDb().transaction(async (tx) => {
    const listingRows = await tx
      .select()
      .from(listings)
      .where(eq(listings.id, input.listingId))
      .for("update");
    const listing = listingRows[0];
    if (!listing) throw new AppError("商品不存在", 404);
    if (listing.sellerId === user.id) throw new AppError("不能购买自己发布的商品", 409);
    if (listing.status !== "active") {
      const reason =
        listing.status === "sold"
          ? "这件闲置已卖出，看看同类商品吧"
          : listing.status === "reserved"
            ? "这件闲置正在面交预约中，暂时无法购买"
            : "这件闲置当前不可购买";
      throw new AppError(reason, 409);
    }

    const conflict = await tx
      .select({ id: meetupOrders.id })
      .from(meetupOrders)
      .where(
        and(
          eq(meetupOrders.listingId, listing.id),
          inArray(meetupOrders.status, ["pending_seller", "confirmed", ...BALANCE_OPEN]),
        ),
      )
      .limit(1);
    if (conflict[0]) throw new AppError("这件闲置已有进行中的交易，暂时无法购买", 409);

    const participantIds = [user.id, listing.sellerId].sort();
    const userRows = await tx
      .select({ id: users.id, balanceCents: users.balanceCents })
      .from(users)
      .where(inArray(users.id, participantIds))
      .orderBy(asc(users.id))
      .for("update");
    const buyerRow = userRows.find((row) => row.id === user.id);
    const sellerRow = userRows.find((row) => row.id === listing.sellerId);
    if (!buyerRow) throw new AppError("用户不存在", 404);
    if (!sellerRow) throw new AppError("卖家账号不存在", 404);

    const priceCents = listing.priceCents;
    if (priceCents <= 0) throw new AppError("商品价格异常，暂时无法购买", 422);
    if (buyerRow.balanceCents < priceCents) {
      throw new AppError(`余额不足，还差 ${formatPrice(priceCents - buyerRow.balanceCents)}，请先到我的钱包充值`, 402);
    }

    const orderId = randomUUID();
    const purchasedAt = new Date();
    const buyerBalanceAfter = buyerRow.balanceCents - priceCents;
    await tx.update(users).set({ balanceCents: buyerBalanceAfter }).where(eq(users.id, user.id));

    await tx.insert(balanceTransactions).values([
      {
        id: randomUUID(),
        userId: user.id,
        type: "payment",
        amountCents: -priceCents,
        balanceAfterCents: buyerBalanceAfter,
        description: `购买「${listing.title}」 · ${orderId}`,
        createdAt: purchasedAt,
      },
    ]);

    await tx.insert(meetupOrders).values({
      id: orderId,
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
      status: "balance_pending",
      paymentMode: "balance",
      paidCents: priceCents,
      paidAt: purchasedAt,
      meetupAt: purchasedAt,
      meetupSpot: listing.meetupSpot,
      note: input.note ?? "",
      handoverCode: generateHandoverCode(randomInt),
      expiresAt: new Date(purchasedAt.getTime() + 7 * DAY),
      createdAt: purchasedAt,
      updatedAt: purchasedAt,
    });
    await tx
      .update(listings)
      .set({ status: "sold", soldAt: purchasedAt, updatedAt: purchasedAt })
      .where(eq(listings.id, listing.id));

    const conversation = await ensureConversation(tx, {
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
    });
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content: `${user.name} 已用余额购买「${listing.title}」，支付 ${formatPrice(priceCents)}。请卖家在订单页确认交易。确认前买家可直接退款，确认后款项冻结，买家确认收货后才会结算。`,
      senderName: user.name,
    });
    return {
      orderId,
      listingTitle: listing.title,
      sellerId: listing.sellerId,
      priceCents,
      conversation,
      message,
    };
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
        title: "闲置已卖出",
        body: `${user.name} 已支付 ${formatPrice(outcome.priceCents)} 购买「${outcome.listingTitle}」，请在订单页确认交易，买家确认收货后款项到账。`,
      },
    ],
  });

  return {
    id: outcome.orderId,
    status: "balance_pending" as const,
    priceCents: outcome.priceCents,
    conversationId: outcome.conversation.id,
  };
}

type OrderTx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

type LockedOrder = { order: MeetupOrder; listingTitle: string; conversation: Conversation };

async function lockOrderAndConversation(tx: OrderTx, orderId: string, userId: string, arbitration = false): Promise<LockedOrder> {
  const orderRows = await tx.select().from(meetupOrders).where(eq(meetupOrders.id, orderId)).for("update");
  const order = orderRows[0] as MeetupOrder | undefined;
  if (!order) throw new AppError("交易订单不存在", 404);
  if (!arbitration && order.buyerId !== userId && order.sellerId !== userId) throw new AppError("无权操作该订单", 403);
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

export async function confirmOrder(user: { id: string; name: string }, orderId: string) {
  await expireStaleOrders();
  const outcome = await getDb().transaction(async (tx) => {
    const { order, listingTitle, conversation } = await lockOrderAndConversation(tx, orderId, user.id);
    const role = orderRoleForUser(order, user.id);
    if (!role || !canPerformOrderAction(order.status as OrderStatus, "confirm", role)) {
      throw new AppError("当前订单无法确认，可能已超时或被处理", 409);
    }
    const status = nextOrderStatus(order.status as OrderStatus, "confirm");
    const now = new Date();
    const balance = status === "frozen";
    const expiresAt = new Date(Math.max(now.getTime(), order.meetupAt.getTime()) + DAY);
    await tx
      .update(meetupOrders)
      .set({ status, confirmedAt: now, expiresAt: balance ? order.expiresAt : expiresAt })
      .where(and(eq(meetupOrders.id, orderId), eq(meetupOrders.status, order.status)));
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content: balance ? `卖家已确认交易「${listingTitle}」，款项已冻结。请双方协商交付，验货后由买家确认收货。` : `卖家已确认面交「${listingTitle}」，请于 ${cnDate(order.meetupAt)} 前往 ${order.meetupSpot}。交接码已生成，验货后由卖家核验。`,
      senderName: user.name,
    });
    return { order, status, listingTitle, conversation, message };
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
        title: outcome.order.paymentMode === "balance" ? "卖家已确认交易" : "卖家已确认面交",
        body: outcome.order.paymentMode === "balance" ? outcome.message.content : `「${outcome.listingTitle}」已确认，请按约定时间前往${outcome.order.meetupSpot}。`,
      },
    ],
  });
  return outcome.status;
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

/**
 * 余额购买订单：买家收到物品后确认收货，交易完成并进入可互评状态。
 * 仅旧版 paid 订单已在支付时向卖家结算。
 */
export async function receivePurchaseOrder(user: { id: string; name: string }, orderId: string) {
  await expireStaleOrders();
  const outcome = await getDb().transaction(async (tx) => {
    const { order, listingTitle, conversation } = await lockOrderAndConversation(tx, orderId, user.id);
    if (order.paymentMode !== "balance") {
      throw new AppError("该订单为面交订单，请由卖家核验交接码完成交易", 409);
    }
    if (order.buyerId !== user.id) throw new AppError("只有买家可以确认收货", 403);
    if (!canPerformOrderAction(order.status, "receive", "buyer")) throw new AppError("订单尚未确认、正在退款或已经结束", 409);
    if (order.status === "frozen") await creditOrder(tx, order, listingTitle, "income");
    const now = new Date();
    await tx
      .update(meetupOrders)
      .set({ status: "completed", completedAt: now })
      .where(and(eq(meetupOrders.id, orderId), eq(meetupOrders.status, order.status)));
    await tx
      .update(users)
      .set({ creditScore: sql`least(${users.creditScore} + 1, 120)` })
      .where(eq(users.id, order.sellerId));
    const message = await appendMessage(tx, {
      conversation,
      senderId: user.id,
      type: "system",
      content: `买家已确认收到「${listingTitle}」，交易完成。双方现在可以互相评价。`,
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
        userId: outcome.order.sellerId,
        type: "order",
        title: "买家已确认收货",
        body: `「${outcome.listingTitle}」交易完成，款项已在你的余额中，快去评价一下这次体验吧。`,
      },
    ],
  });
}

// 在持有订单行锁的事务中，只允许向一个账户释放实付金额。
async function creditOrder(tx: OrderTx, order: MeetupOrder, title: string, type: "income" | "refund") {
  const amount = order.paidCents;
  if (!amount || amount < 0) throw new AppError("订单实付金额异常", 409);
  const userId = type === "income" ? order.sellerId : order.buyerId;
  const [account] = await tx.select({ balance: users.balanceCents }).from(users)
    .where(eq(users.id, userId)).for("update");
  if (!account) throw new AppError("收款账户不存在", 404);
  const balanceAfterCents = account.balance + amount;
  await tx.update(users).set({ balanceCents: balanceAfterCents }).where(eq(users.id, userId));
  await tx.insert(balanceTransactions).values({
    id: randomUUID(), userId, type, amountCents: amount, balanceAfterCents,
    description: `${type === "income" ? "售出" : "退款"}「${title}」 · ${order.id}`,
  });
}

const refundTitles = {
  refund: "买家已直接退款",
  request: "买家申请全额退款",
  approve: "卖家已同意退款",
  decline: "卖家已拒绝退款",
  withdraw: "买家已撤回退款申请",
  escalate: "买家已申请客服介入",
  resolve_refund: "客服已同意退款",
  resolve_resume: "客服已驳回退款，恢复待收货",
};

export async function handleRefund(
  user: { id: string; name: string; role: string },
  orderId: string,
  input: { action: keyof typeof refundTitles; reason?: string; requestedAt?: string },
) {
  const { action, reason } = input;
  const arbitration = action === "resolve_refund" || action === "resolve_resume";
  if (arbitration && user.role !== "admin") throw new AppError("仅客服可裁决", 403);
  const outcome = await getDb().transaction(async (tx) => {
    const { order, listingTitle, conversation } = await lockOrderAndConversation(tx, orderId, user.id, arbitration);
    const participant = orderRoleForUser(order, user.id);
    if (arbitration && participant) throw new AppError("不能裁决自己的交易", 403);
    const role = arbitration ? "admin" : participant;
    if (order.paymentMode !== "balance" || !role || !canPerformOrderAction(order.status, action, role)) {
      throw new AppError("当前无法执行此操作，请刷新订单", 409);
    }
    if (action !== "request" && action !== "refund" && input.requestedAt !== order.refundRequestedAt?.toISOString()) {
      throw new AppError("退款申请已变更，请刷新订单", 409);
    }
    if (action === "escalate" && !canEscalate(order.status, order.refundRequestedAt)) {
      throw new AppError("卖家拒绝或申请满 48 小时后可申请客服介入", 409);
    }
    if ((action === "request" || action === "decline" || arbitration) && !reason) {
      throw new AppError("请填写原因", 422);
    }
    const status = nextOrderStatus(order.status, action);
    const now = new Date();
    if (status === "refunded") {
      await creditOrder(tx, order, listingTitle, "refund");
      await tx.update(listings).set({
        status: sql`if(${listings.status} = 'sold', 'active', ${listings.status})`, soldAt: null, updatedAt: now,
      }).where(eq(listings.id, order.listingId));
    }
    if (arbitration) {
      await tx.insert(auditLogs).values({
        id: randomUUID(), adminId: user.id, action, targetType: "order", targetId: orderId, detail: reason,
      });
    }
    await tx.update(meetupOrders).set({
      status, updatedAt: now,
      ...(action === "request" && { refundReason: reason, refundRequestedAt: now, sellerReply: null, resolution: null }),
      ...(action === "decline" && { sellerReply: reason }),
      ...(action === "withdraw" && { refundReason: null, sellerReply: null, refundRequestedAt: null }),
      ...(arbitration && { resolution: reason }),
    }).where(eq(meetupOrders.id, orderId));

    const title = refundTitles[action];
    const content = `「${listingTitle}」${title}${reason ? "，原因：" + reason : ""}。` +
      (status === "refunded" ? `${formatPrice(order.paidCents!)} 已退回买家余额。` : "款项继续冻结。");
    const message = await appendMessage(tx, {
      conversation, senderId: user.id, type: "system", content, senderName: user.name,
    });
    return { order, conversation, message, title, status };
  });
  const participantIds = [outcome.order.buyerId, outcome.order.sellerId];
  await dispatchEffect({
    orderId, participantIds, conversation: outcome.conversation, message: outcome.message,
    notifications: participantIds.filter(id => id !== user.id).map(userId => ({
      userId, type: "order", title: outcome.title, body: outcome.message.content.slice(0, 300),
    })),
  });
  return outcome.status;
}

export async function reviewMeetupOrder(
  user: { id: string; name: string },
  orderId: string,
  input: { rating: number; content?: string },
) {
  const outcome = await getDb().transaction(async (tx) => {
    const orderRows = await tx.select().from(meetupOrders).where(eq(meetupOrders.id, orderId)).limit(1);
    const order = orderRows[0] as MeetupOrder | undefined;
    if (!order) throw new AppError("交易订单不存在", 404);
    if (order.buyerId !== user.id && order.sellerId !== user.id) throw new AppError("无权评价该订单", 403);
    if (order.status !== "completed") throw new AppError("交易完成后才能评价", 409);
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
  conversationId: string | null;
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage: string | null;
  priceCents: number;
  status: OrderStatus;
  role: "buyer" | "seller";
  paymentMode: "meetup" | "balance";
  paidCents: number | null;
  paidAt: string | null;
  refundReason: string | null;
  refundRequestedAt: string | null;
  sellerReply: string | null;
  resolution: string | null;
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
      conversationId: conversations.id,
      listingTitle: listings.title,
      listingImage: sql<string | null>`(select url from listing_images li where li.listing_id = ${listings.id} order by li.sort_order asc limit 1)`,
      priceCents: listings.priceCents,
    })
    .from(meetupOrders)
    .innerJoin(listings, eq(meetupOrders.listingId, listings.id))
    .leftJoin(conversations, and(
      eq(conversations.listingId, meetupOrders.listingId),
      eq(conversations.buyerId, meetupOrders.buyerId),
      eq(conversations.sellerId, meetupOrders.sellerId),
    ))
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

  return rows.map(({ order, conversationId, listingTitle, listingImage, priceCents }) => {
    const role = order.buyerId === userId ? ("buyer" as const) : ("seller" as const);
    const counterpartId = role === "buyer" ? order.sellerId : order.buyerId;
    const myReview = userReviewMap.get(order.id);
    const counterpartReview = counterpartReviewMap.get(order.id);
    const reputation = reputationMap.get(counterpartId);
    const counterpartRep = role === "buyer" ? reputation?.seller : reputation?.buyer;
    const status = order.status as OrderStatus;
    return {
      id: order.id,
      conversationId,
      listingId: order.listingId,
      listingTitle,
      listingImage,
      priceCents: order.paidCents ?? priceCents,
      status,
      role,
      paymentMode: order.paymentMode === "balance" ? ("balance" as const) : ("meetup" as const),
      paidCents: order.paidCents,
      refundReason: order.refundReason,
      refundRequestedAt: order.refundRequestedAt?.toISOString() ?? null,
      sellerReply: order.sellerReply,
      resolution: order.resolution,
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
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