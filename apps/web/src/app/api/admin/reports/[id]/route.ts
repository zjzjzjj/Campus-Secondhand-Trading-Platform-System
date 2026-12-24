import { and, eq, sql } from "drizzle-orm";
import { getDb, listings, postComments, posts, reports, users } from "@campus/db";
import { adminReportSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { writeAudit } from "@/lib/admin";
import { notify } from "@/lib/notifications";

async function hideComment(commentId: string) {
  const db = getDb();
  const rows = await db
    .select({
      id: postComments.id,
      authorId: postComments.authorId,
      postId: postComments.postId,
      content: postComments.content,
      status: postComments.status,
    })
    .from(postComments)
    .where(eq(postComments.id, commentId))
    .limit(1);
  const comment = rows[0];
  if (!comment) return null;
  if (comment.status === "visible") {
    await db.transaction(async (tx) => {
      await tx.update(postComments).set({ status: "hidden" }).where(eq(postComments.id, comment.id));
      await tx
        .update(posts)
        .set({ commentCount: sql`greatest(${posts.commentCount} - 1, 0)` })
        .where(eq(posts.id, comment.postId));
    });
  }
  return comment;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireApiAdmin(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, adminReportSchema);
    const db = getDb();
    const rows = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
    const report = rows[0];
    if (!report) throw new AppError("举报不存在", 404);
    if (report.status !== "open") throw new AppError("该举报已处理", 409);

    const now = new Date();
    let resolution = input.note || "";
    if (input.action === "takedown") {
      if (report.targetType === "listing") {
        const listingRows = await db.select().from(listings).where(eq(listings.id, report.targetId)).limit(1);
        const listing = listingRows[0];
        if (!listing) throw new AppError("被举报商品不存在", 404);
        await db.update(listings).set({ status: "removed" }).where(eq(listings.id, listing.id));
        resolution = resolution || "举报成立，商品已下架";
        await notify({
          userId: listing.sellerId,
          type: "system",
          title: "你的商品已被下架",
          body: `「${listing.title}」因违规被下架：${resolution}`,
          link: "/me/listings",
        });
      } else if (report.targetType === "post") {
        const postRows = await db.select().from(posts).where(eq(posts.id, report.targetId)).limit(1);
        const post = postRows[0];
        if (!post) throw new AppError("被举报笔记不存在", 404);
        await db.update(posts).set({ status: "hidden" }).where(eq(posts.id, post.id));
        resolution = resolution || "举报成立，笔记已隐藏";
        await notify({
          userId: post.authorId,
          type: "system",
          title: "你的笔记已被隐藏",
          body: `「${post.title}」因违规被隐藏：${resolution}`,
          link: `/community/user/${post.authorId}`,
        });
      } else if (report.targetType === "comment") {
        const comment = await hideComment(report.targetId);
        if (!comment) throw new AppError("被举报评论不存在", 404);
        resolution = resolution || "举报成立，评论已隐藏";
        await notify({
          userId: comment.authorId,
          type: "system",
          title: "你的评论已被隐藏",
          body: `你在校园圈的一条评论因违规被隐藏：${resolution}`,
          link: `/community/${comment.postId}`,
        });
      } else {
        throw new AppError("该类型举报不支持隐藏内容", 400);
      }
    } else if (input.action === "ban") {
      let targetUserId: string | null = null;
      let label = "";
      if (report.targetType === "user") {
        targetUserId = report.targetId;
      } else if (report.targetType === "listing") {
        const listingRows = await db.select().from(listings).where(eq(listings.id, report.targetId)).limit(1);
        targetUserId = listingRows[0]?.sellerId ?? null;
        label = listingRows[0]?.title ?? "";
        if (listingRows[0]) {
          await db.update(listings).set({ status: "removed" }).where(eq(listings.id, listingRows[0].id));
        }
      } else if (report.targetType === "post") {
        const postRows = await db.select().from(posts).where(eq(posts.id, report.targetId)).limit(1);
        const post = postRows[0];
        targetUserId = post?.authorId ?? null;
        label = post?.title ?? "";
        if (post) {
          await db.update(posts).set({ status: "hidden" }).where(eq(posts.id, post.id));
        }
      } else if (report.targetType === "comment") {
        const comment = await hideComment(report.targetId);
        targetUserId = comment?.authorId ?? null;
        label = comment ? comment.content.slice(0, 20) : "";
      }
      if (!targetUserId) throw new AppError("无法定位被举报用户", 400);
      await db
        .update(users)
        .set({ status: "banned", bannedReason: resolution || "多次违规或严重违规" })
        .where(eq(users.id, targetUserId));
      await db
        .update(posts)
        .set({ status: "hidden" })
        .where(and(eq(posts.authorId, targetUserId), eq(posts.status, "published")));
      resolution = resolution || `举报成立，已封禁相关账号${label ? `并隐藏「${label}」` : ""}`;
      await notify({
        userId: targetUserId,
        type: "system",
        title: "账号已被限制",
        body: `你的账号因违规被限制：${resolution}`,
      });
    } else {
      resolution = resolution || "经核实未发现违规，举报驳回";
    }

    await db
      .update(reports)
      .set({
        status: input.action === "dismiss" ? "dismissed" : "resolved",
        handledBy: admin.id,
        resolution,
        handledAt: now,
      })
      .where(eq(reports.id, id));
    await writeAudit(admin.id, `report_${input.action}`, "report", id, resolution);
    await notify({
      userId: report.reporterId,
      type: "system",
      title: "你的举报已处理",
      body: `处理结果：${resolution}`,
      link: "/notifications",
    });
    return ok({ id, status: input.action === "dismiss" ? "dismissed" : "resolved" });
  } catch (error) {
    return handleRouteError(error);
  }
}