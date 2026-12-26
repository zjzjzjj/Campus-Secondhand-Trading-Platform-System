import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { getDb, conversations, notifications, sessions, users } from "@campus/db";

export const SESSION_COOKIE = "campus_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: "student" | "admin";
  school: string | null;
  studentNo: string | null;
  campusArea: string | null;
  bio: string | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected";
  creditScore: number;
  status: "active" | "banned";
  createdAt: Date;
};

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function randomCode(length = 6) {
  return String(randomInt(0, 10 ** length)).padStart(length, "0");
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const rows = await getDb()
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarUrl: users.avatarUrl,
        role: users.role,
        school: users.school,
        studentNo: users.studentNo,
        campusArea: users.campusArea,
        bio: users.bio,
        verificationStatus: users.verificationStatus,
        creditScore: users.creditScore,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.id, hashSessionToken(token)), gt(sessions.expiresAt, new Date())))
      .limit(1);
    const user = rows[0];
    if (!user || user.status !== "active") return null;
    return user;
  } catch (error) {
    console.error("[auth] 读取会话失败", error);
    return null;
  }
});

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await getDb().insert(sessions).values({
    id: hashSessionToken(token),
    userId,
    expiresAt,
  });
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  const isHttps = (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd && isHttps,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await getDb().delete(sessions).where(eq(sessions.id, hashSessionToken(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const target = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";
    redirect(target);
  }
  return user;
}

export async function requireVerified(nextPath?: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (user.verificationStatus !== "verified") redirect("/me/verify");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/");
  return user;
}

export const getUnreadCounts = cache(async (userId: string) => {
  const db = getDb();
  const [conversationRows, notificationRows] = await Promise.all([
    db
      .select({
        buyerId: conversations.buyerId,
        sellerId: conversations.sellerId,
        buyerUnread: conversations.buyerUnread,
        sellerUnread: conversations.sellerUnread,
      })
      .from(conversations)
      .where(or(eq(conversations.buyerId, userId), eq(conversations.sellerId, userId))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
  ]);
  const messages = conversationRows.reduce(
    (sum, row) => sum + (row.buyerId === userId ? row.buyerUnread : row.sellerUnread),
    0,
  );
  return { messages, notifications: Number(notificationRows[0]?.count ?? 0) };
});
