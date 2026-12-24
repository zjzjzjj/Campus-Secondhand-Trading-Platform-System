import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { campusVerifications, getDb, users } from "@campus/db";
import { verificationSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制", 403);
    if (user.verificationStatus === "verified") throw new AppError("你已完成校园认证，无需重复提交", 409);
    const input = await parseJson(request, verificationSchema);
    if (input.proofUrl && !/^(\/api\/files\/|\/demo\/)/.test(input.proofUrl)) {
      throw new AppError("证明材料地址不合法", 422);
    }
    const db = getDb();
    const pending = await db
      .select({ id: campusVerifications.id })
      .from(campusVerifications)
      .where(and(eq(campusVerifications.userId, user.id), eq(campusVerifications.status, "pending")))
      .limit(1);
    if (pending[0]) throw new AppError("你的认证申请正在审核中，请耐心等待", 409);

    await db.transaction(async (tx) => {
      await tx.insert(campusVerifications).values({
        id: randomUUID(),
        userId: user.id,
        school: input.school,
        studentNo: input.studentNo,
        note: input.note || "",
        proofUrl: input.proofUrl ?? null,
      });
      await tx
        .update(users)
        .set({
          school: input.school,
          studentNo: input.studentNo,
          verificationStatus: "pending",
        })
        .where(eq(users.id, user.id));
    });
    return ok({ status: "pending" }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}