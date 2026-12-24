import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, notifications } from "@campus/db";
import { emitToUser } from "./realtime";

type NotifyInput = {
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
};

export async function notify(input: NotifyInput) {
  const id = randomUUID();
  await getDb().insert(notifications).values({
    id,
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    link: input.link ?? null,
  });
  const unreadRows = await getDb()
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(and(eq(notifications.userId, input.userId), isNull(notifications.readAt)));
  await emitToUser(input.userId, "notification:new", {
    id,
    title: input.title,
    body: input.body,
    link: input.link ?? null,
    unreadCount: Number(unreadRows[0]?.count ?? 0),
  });
  return id;
}