import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { deletePostComment } from "@/lib/community";
import { writeAudit } from "@/lib/admin";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const result = await deletePostComment(id, { id: user.id, role: user.role });
    if (user.role === "admin") {
      await writeAudit(user.id, "delete_post_comment", "comment", id, "管理员删除评论");
    }
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";