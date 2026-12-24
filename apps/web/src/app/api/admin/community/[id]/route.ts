import { adminPostVisibilitySchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { deleteCommunityPost, setCommunityPostVisibility } from "@/lib/community";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireApiAdmin(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, adminPostVisibilitySchema);
    const result = await setCommunityPostVisibility(id, input.action, input.note);
    await writeAudit(
      admin.id,
      input.action === "hide" ? "hide_post" : "restore_post",
      "post",
      id,
      input.note || (input.action === "hide" ? "管理员隐藏笔记" : "管理员恢复笔记"),
    );
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireApiAdmin(await getCurrentUser());
    const { id } = await params;
    const result = await deleteCommunityPost(id, { id: admin.id, role: admin.role });
    await writeAudit(admin.id, "delete_post", "post", id, "管理员删除笔记");
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";