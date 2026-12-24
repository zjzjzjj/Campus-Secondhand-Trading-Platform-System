import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, listings, messages, postComments, posts, reports, users } from "@campus/db";
import { reportCreateSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    rateLimit(`report:${user.id}`, 10, 60 * 60 * 1000);
    const input = await parseJson(request, reportCreateSchema);
    const db = getDb();
    if (input.targetType === "listing") {
      const rows = await db.select({ id: listings.id }).from(listings).where(eq(listings.id, input.targetId)).limit(1);
      if (!rows[0]) throw new AppError("举报的商品不存在", 404);
    } else if (input.targetType === "user") {
      const rows = await db.select({ id: users.id }).from(users).where(eq(users.id, input.targetId)).limit(1);
      if (!rows[0]) throw new AppError("举报的用户不存在", 404);
      if (input.targetId === user.id) throw new AppError("不能举报自己", 400);
    } else if (input.targetType === "message") {
      const rows = await db.select({ id: messages.id }).from(messages).where(eq(messages.id, input.targetId)).limit(1);
      if (!rows[0]) throw new AppError("举报的消息不存在", 404);
    } else if (input.targetType === "post") {
      const rows = await db
        .select({ id: posts.id, authorId: posts.authorId, status: posts.status })
        .from(posts)
        .where(eq(posts.id, input.targetId))
        .limit(1);
      const post = rows[0];
      if (!post || post.status !== "published") throw new AppError("举报的笔记不存在或已隐藏", 404);
      if (post.authorId === user.id) throw new AppError("不能举报自己发布的笔记", 400);
    } else {
      const rows = await db
        .select({ id: postComments.id, authorId: postComments.authorId, status: postComments.status })
        .from(postComments)
        .where(eq(postComments.id, input.targetId))
        .limit(1);
      const comment = rows[0];
      if (!comment || comment.status !== "visible") throw new AppError("举报的评论不存在或已隐藏", 404);
      if (comment.authorId === user.id) throw new AppError("不能举报自己发布的评论", 400);
    }
    const duplicate = await db
      .select({ id: reports.id })
      .from(reports)
      .where(
        and(
          eq(reports.reporterId, user.id),
          eq(reports.targetType, input.targetType),
          eq(reports.targetId, input.targetId),
          eq(reports.status, "open"),
        ),
      )
      .limit(1);
    if (duplicate[0]) throw new AppError("你已经举报过这条内容，管理员正在处理中", 409);
    const id = randomUUID();
    await db.insert(reports).values({
      id,
      reporterId: user.id,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      detail: input.detail || "",
    });
    return ok({ id, reported: true }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}