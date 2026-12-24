import { postInputSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { deleteCommunityPost, getCommunityPostDetail, updateCommunityPost } from "@/lib/community";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getCurrentUser();
    const post = await getCommunityPostDetail(id, user?.id);
    if (!post) throw new AppError("笔记不存在或已隐藏", 404);
    return ok(post);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, postInputSchema);
    const result = await updateCommunityPost(user.id, id, input);
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const result = await deleteCommunityPost(id, { id: user.id, role: user.role });
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";