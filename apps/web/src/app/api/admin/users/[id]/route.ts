import { eq } from "drizzle-orm";
import { getDb, users } from "@campus/db";
import { adminUserSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { writeAudit } from "@/lib/admin";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireApiAdmin(await getCurrentUser());
    const { id } = await params;
    if (id === admin.id) throw new AppError("不能封禁自己的管理员账号", 400);
    const input = await parseJson(request, adminUserSchema);
    const db = getDb();
    const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
    const target = rows[0];
    if (!target) throw new AppError("用户不存在", 404);
    if (target.role === "admin") throw new AppError("不能封禁管理员账号", 400);
    const ban = input.action === "ban";
    await db
      .update(users)
      .set({ status: ban ? "banned" : "active", bannedReason: ban ? input.note || "违反校园集市规范" : null })
      .where(eq(users.id, id));
    await writeAudit(admin.id, ban ? "ban_user" : "unban_user", "user", id, input.note || (ban ? "封禁账号" : "解除封禁"));
    return ok({ id, status: ban ? "banned" : "active" });
  } catch (error) {
    return handleRouteError(error);
  }
}