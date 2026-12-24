import { and, eq } from "drizzle-orm";
import { getDb, posts, users } from "@campus/db";
import { postCommentSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { addPostComment, getCommunityComments } from "@/lib/community";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const postRows = await getDb()
      .select({ authorId: posts.authorId })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(and(eq(posts.id, id), eq(posts.status, "published"), eq(users.status, "active")))
      .limit(1);
    const post = postRows[0];
    if (!post) throw new AppError("笔记不存在或已隐藏", 404);
    const viewer = await getCurrentUser();
    const comments = await getCommunityComments(id, {
      viewer: viewer ? { id: viewer.id, role: viewer.role } : null,
      postAuthorId: post.authorId,
    });
    return ok(comments);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法评论", 403);
    rateLimit(`community-comment:${user.id}`, 20, 60 * 1000);
    const { id } = await params;
    const input = await parseJson(request, postCommentSchema);
    const comment = await addPostComment(id, user, input.content);
    return ok(comment, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";