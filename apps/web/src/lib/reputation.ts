import "server-only";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, listingImages, listings, meetupOrders, reviews, users } from "@campus/db";

export type ReputationSummary = { rating: number; count: number };
export type UserReputation = { seller: ReputationSummary; buyer: ReputationSummary };

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

export async function getReputationsForUsers(userIds: string[]): Promise<Map<string, UserReputation>> {
  const unique = Array.from(new Set(userIds));
  const map = new Map<string, UserReputation>();
  for (const id of unique) {
    map.set(id, {
      seller: { rating: 0, count: 0 },
      buyer: { rating: 0, count: 0 },
    });
  }
  if (unique.length === 0) return map;

  const roleSql = sql<"seller" | "buyer">`case when ${reviews.revieweeId} = ${meetupOrders.sellerId} then 'seller' else 'buyer' end`;
  const rows = await getDb()
    .select({
      userId: reviews.revieweeId,
      role: roleSql,
      rating: sql<number>`avg(${reviews.rating})`,
      count: sql<number>`count(*)`,
    })
    .from(reviews)
    .innerJoin(meetupOrders, eq(reviews.orderId, meetupOrders.id))
    .where(inArray(reviews.revieweeId, unique))
    .groupBy(reviews.revieweeId, roleSql);

  for (const row of rows) {
    const entry = map.get(row.userId);
    if (!entry) continue;
    const target = row.role === "seller" ? entry.seller : entry.buyer;
    target.rating = round1(Number(row.rating ?? 0));
    target.count = Number(row.count ?? 0);
  }
  return map;
}

export async function getUserReputation(userId: string): Promise<UserReputation> {
  const map = await getReputationsForUsers([userId]);
  return map.get(userId) ?? { seller: { rating: 0, count: 0 }, buyer: { rating: 0, count: 0 } };
}

export type UserReviewItem = {
  id: string;
  rating: number;
  content: string;
  createdAt: Date;
  reviewerId: string;
  reviewerName: string;
  reviewerAvatar: string | null;
  role: "seller" | "buyer";
  orderId: string;
  listingId: string;
  listingTitle: string;
};

export async function getReviewsForUser(userId: string, limit = 20): Promise<UserReviewItem[]> {
  const rows = await getDb()
    .select({
      id: reviews.id,
      rating: reviews.rating,
      content: reviews.content,
      createdAt: reviews.createdAt,
      reviewerId: reviews.reviewerId,
      reviewerName: users.name,
      reviewerAvatar: users.avatarUrl,
      role: sql<"seller" | "buyer">`case when ${reviews.revieweeId} = ${meetupOrders.sellerId} then 'seller' else 'buyer' end`,
      orderId: meetupOrders.id,
      listingId: meetupOrders.listingId,
      listingTitle: listings.title,
    })
    .from(reviews)
    .innerJoin(meetupOrders, eq(reviews.orderId, meetupOrders.id))
    .innerJoin(listings, eq(meetupOrders.listingId, listings.id))
    .innerJoin(users, eq(reviews.reviewerId, users.id))
    .where(eq(reviews.revieweeId, userId))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, content: row.content ?? "" }));
}