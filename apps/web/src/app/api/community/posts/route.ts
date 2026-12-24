import { postInputSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { createCommunityPost, getCommunityPosts } from "@/lib/community";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const user = await getCurrentUser();
    const tab = url.searchParams.get("tab") === "following" ? "following" : "discover";
    const category = url.searchParams.get("category") ?? undefined;
    const q = url.searchParams.get("q") ?? undefined;
    const cursor = url.searchParams.get("cursor");
    const limit = Number(url.searchParams.get("limit") ?? 12) || 12;
    const data = await getCommunityPosts({ tab, category, q, cursor, limit }, user?.id);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法发布笔记", 403);
    rateLimit(`community-post:${user.id}`, 8, 10 * 60 * 1000);
    const input = await parseJson(request, postInputSchema);
    const result = await createCommunityPost(user, input);
    return ok(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";