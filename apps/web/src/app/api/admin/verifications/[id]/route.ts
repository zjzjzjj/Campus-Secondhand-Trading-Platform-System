import { eq } from "drizzle-orm";
import { campusVerifications, getDb, users } from "@campus/db";
import { adminVerificationSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { writeAudit } from "@/lib/admin";
import { notify } from "@/lib/notifications";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireApiAdmin(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, adminVerificationSchema);
    const db = getDb();
    const rows = await db.select().from(campusVerifications).where(eq(campusVerifications.id, id)).limit(1);
    const record = rows[0];
    if (!record) throw new AppError("认证申请不存在", 404);
    const approved = input.action === "approve";
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(campusVerifications)
        .set({
          status: approved ? "approved" : "rejected",
          reviewNote: input.note || (approved ? "资料核验通过" : "资料不清晰，请补充后重新提交"),
          reviewedBy: admin.id,
          reviewedAt: now,
        })
        .where(eq(campusVerifications.id, id));
      await tx
        .update(users)
        .set({
          verificationStatus: approved ? "verified" : "rejected",
          school: record.school,
          studentNo: record.studentNo,
        })
        .where(eq(users.id, record.userId));
    });
    await writeAudit(
      admin.id,
      approved ? "approve_verification" : "reject_verification",
      "user",
      record.userId,
      input.note || (approved ? "校园认证通过" : "校园认证驳回"),
    );
    await notify({
      userId: record.userId,
      type: "system",
      title: approved ? "校园认证已通过" : "校园认证未通过",
      body: approved
        ? "现在可以发布闲置、收藏商品和发起面交预约了。"
        : `认证未通过：${input.note || "请核对学号与学校信息后重新提交"}`,
      link: "/me",
    });
    return ok({ id, status: approved ? "approved" : "rejected" });
  } catch (error) {
    return handleRouteError(error);
  }
}