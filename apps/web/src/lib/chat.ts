import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, or, sql } from "drizzle-orm";
import {
  conversations,
  getDb,
  listings,
  messages,
  meetupOrders,
  users,
  type Conversation,
} from "@campus/db";
import { emitToUser } from "./realtime";

// 允许在普通连接或事务对象上复用同一组辅助函数。
// eslint-disable-next-line
type DbLike = any;

export type MessageDTO = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string | null;
  senderRole: "buyer" | "seller" | "system";
  type: "text" | "image" | "system";
  content: string;
  imageUrl: string | null;
  createdAt: string;
};

export function serializeMessage(
  row: {
    id: string;
    conversationId: string;
    senderId: string;
    type: "text" | "image" | "system";
    content: string;
    imageUrl: string | null;
    createdAt: Date;
  },
  conversation: { buyerId: string; sellerId: string },
  senderName: string | null,
): MessageDTO {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    senderName: row.type === "system" ? null : senderName,
    senderRole:
      row.type === "system"
        ? "system"
        : row.senderId === conversation.buyerId
          ? "buyer"
          : "seller",
    type: row.type,
    content: row.content,
    imageUrl: row.imageUrl,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function ensureConversation(
  executor: DbLike,
  input: { listingId: string; buyerId: string; sellerId: string },
): Promise<Conversation> {
  const existing = await executor
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.listingId, input.listingId),
        eq(conversations.buyerId, input.buyerId),
        eq(conversations.sellerId, input.sellerId),
      ),
    )
    .limit(1);
  if (existing[0]) return existing[0];
  const id = randomUUID();
  await executor.insert(conversations).values({
    id,
    listingId: input.listingId,
    buyerId: input.buyerId,
    sellerId: input.sellerId,
  });
  const created = await executor.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  return created[0];
}

export async function appendMessage(
  executor: DbLike,
  input: {
    conversation: Conversation;
    senderId: string;
    type: "text" | "image" | "system";
    content: string;
    imageUrl?: string | null;
    senderName?: string | null;
    bumpUnread?: boolean;
  },
) {
  const id = randomUUID();
  const now = new Date();
  const row = {
    id,
    conversationId: input.conversation.id,
    senderId: input.senderId,
    type: input.type,
    content: input.content,
    imageUrl: input.imageUrl ?? null,
    createdAt: now,
  };
  await executor.insert(messages).values(row);
  const preview = input.type === "image" ? "[图片]" : input.content.slice(0, 150);
  const bumpUnread = input.bumpUnread ?? input.type !== "system";
  const recipientIsBuyer = input.conversation.buyerId !== input.senderId;
  const unreadUpdate = bumpUnread
    ? recipientIsBuyer
      ? { buyerUnread: sql`${conversations.buyerUnread} + 1` }
      : { sellerUnread: sql`${conversations.sellerUnread} + 1` }
    : {};
  await executor
    .update(conversations)
    .set({ lastMessageAt: now, lastMessagePreview: preview, ...unreadUpdate })
    .where(eq(conversations.id, input.conversation.id));
  return serializeMessage(row, input.conversation, input.senderName ?? null);
}

export async function getConversationList(userId: string) {
  const rows = await getDb()
    .select({
      id: conversations.id,
      listingId: conversations.listingId,
      buyerId: conversations.buyerId,
      sellerId: conversations.sellerId,
      lastMessageAt: conversations.lastMessageAt,
      lastMessagePreview: conversations.lastMessagePreview,
      buyerUnread: conversations.buyerUnread,
      sellerUnread: conversations.sellerUnread,
      listingTitle: listings.title,
      listingPrice: listings.priceCents,
      listingStatus: listings.status,
      listingImage: sql<string | null>`(select url from listing_images li where li.listing_id = ${listings.id} order by li.sort_order asc limit 1)`,
      buyerName: sql<string>`(select name from users u where u.id = ${conversations.buyerId})`,
      sellerName: sql<string>`(select name from users u where u.id = ${conversations.sellerId})`,
      buyerVerified: sql<number>`(select verification_status = 'verified' from users u where u.id = ${conversations.buyerId})`,
      sellerVerified: sql<number>`(select verification_status = 'verified' from users u where u.id = ${conversations.sellerId})`,
    })
    .from(conversations)
    .innerJoin(listings, eq(conversations.listingId, listings.id))
    .where(or(eq(conversations.buyerId, userId), eq(conversations.sellerId, userId)))
    .orderBy(desc(conversations.lastMessageAt), desc(conversations.createdAt));

  return rows.map((row) => {
    const isBuyer = row.buyerId === userId;
    return {
      id: row.id,
      listingId: row.listingId,
      listingTitle: row.listingTitle,
      listingPrice: row.listingPrice,
      listingStatus: row.listingStatus,
      listingImage: row.listingImage,
      counterpartName: isBuyer ? row.sellerName : row.buyerName,
      counterpartId: isBuyer ? row.sellerId : row.buyerId,
      counterpartVerified: Boolean(isBuyer ? row.sellerVerified : row.buyerVerified),
      role: isBuyer ? ("buyer" as const) : ("seller" as const),
      unread: isBuyer ? row.buyerUnread : row.sellerUnread,
      lastMessagePreview: row.lastMessagePreview,
      lastMessageAt: row.lastMessageAt ? row.lastMessageAt.toISOString() : null,
    };
  });
}

export type ConversationListItem = Awaited<ReturnType<typeof getConversationList>>[number];

export async function getConversationDetail(conversationId: string, userId: string, orderId?: string) {
  const rows = await getDb()
    .select({
      conversation: conversations,
      listingId: listings.id,
      listingTitle: listings.title,
      listingPrice: listings.priceCents,
      listingStatus: listings.status,
      listingImage: sql<string | null>`(select url from listing_images li where li.listing_id = ${listings.id} order by li.sort_order asc limit 1)`,
      buyerName: users.name,
      buyerVerified: users.verificationStatus,
    })
    .from(conversations)
    .innerJoin(listings, eq(conversations.listingId, listings.id))
    .innerJoin(users, eq(conversations.buyerId, users.id))
    .where(eq(conversations.id, conversationId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.conversation.buyerId !== userId && row.conversation.sellerId !== userId) return null;

  const [order] = await getDb().select({ id: meetupOrders.id, status: meetupOrders.status, paidCents: meetupOrders.paidCents })
    .from(meetupOrders)
    .where(and(
      eq(meetupOrders.listingId, row.listingId),
      eq(meetupOrders.buyerId, row.conversation.buyerId),
      eq(meetupOrders.sellerId, row.conversation.sellerId),
      orderId ? eq(meetupOrders.id, orderId) : undefined,
    )).orderBy(desc(meetupOrders.createdAt)).limit(1);
  const sellerRows = await getDb()
    .select({ name: users.name, verified: users.verificationStatus })
    .from(users)
    .where(eq(users.id, row.conversation.sellerId))
    .limit(1);
  const seller = sellerRows[0];

  const messageRows = await getDb()
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      senderId: messages.senderId,
      type: messages.type,
      content: messages.content,
      imageUrl: messages.imageUrl,
      createdAt: messages.createdAt,
      senderName: users.name,
    })
    .from(messages)
    .leftJoin(users, eq(messages.senderId, users.id))
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const isBuyer = row.conversation.buyerId === userId;
  return {
    order: order ?? null,
    conversation: {
      id: row.conversation.id,
      listingId: row.listingId,
      buyerId: row.conversation.buyerId,
      sellerId: row.conversation.sellerId,
      role: isBuyer ? ("buyer" as const) : ("seller" as const),
    },
    listing: {
      id: row.listingId,
      title: row.listingTitle,
      priceCents: row.listingPrice,
      status: row.listingStatus,
      imageUrl: row.listingImage,
    },
    counterpart: {
      id: isBuyer ? row.conversation.sellerId : row.conversation.buyerId,
      name: isBuyer ? (seller?.name ?? "卖家") : row.buyerName,
      verified: (isBuyer ? seller?.verified : row.buyerVerified) === "verified",
    },
    messages: messageRows.map((message) =>
      serializeMessage(message, row.conversation, message.senderName ?? null),
    ),
  };
}

export async function markConversationRead(conversationId: string, userId: string) {
  const rows = await getDb().select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
  const conv = rows[0];
  if (!conv) return;
  if (conv.buyerId === userId) {
    await getDb().update(conversations).set({ buyerUnread: 0 }).where(eq(conversations.id, conversationId));
  } else if (conv.sellerId === userId) {
    await getDb().update(conversations).set({ sellerUnread: 0 }).where(eq(conversations.id, conversationId));
  }
}

export async function findOrCreateConversation(userId: string, listingId: string) {
  const listingRows = await getDb().select().from(listings).where(eq(listings.id, listingId)).limit(1);
  const listing = listingRows[0];
  if (!listing) return { error: "商品不存在", status: 404 as const };
  if (listing.sellerId === userId) return { error: "不能和自己发起会话", status: 400 as const };
  if (!["active", "reserved"].includes(listing.status)) return { error: "这件物品当前无法发起会话", status: 400 as const };
  const conv = await ensureConversation(getDb(), {
    listingId,
    buyerId: userId,
    sellerId: listing.sellerId,
  });
  return { conversation: conv };
}

export async function emitMessageEvent(participantIds: string[], event: string, payload: unknown) {
  await Promise.all(participantIds.map((id) => emitToUser(id, event, payload)));
}

export async function getUnreadMessageTotal(userId: string) {
  const rows = await getDb()
    .select({
      buyerId: conversations.buyerId,
      sellerId: conversations.sellerId,
      buyerUnread: conversations.buyerUnread,
      sellerUnread: conversations.sellerUnread,
    })
    .from(conversations)
    .where(or(eq(conversations.buyerId, userId), eq(conversations.sellerId, userId)));
  return rows.reduce(
    (sum, row) => sum + (row.buyerId === userId ? row.buyerUnread : row.sellerUnread),
    0,
  );
}