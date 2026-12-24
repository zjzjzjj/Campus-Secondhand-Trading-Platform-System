import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb, users, verificationCodes } from "@campus/db";
import { CAMPUS_NAME, registerSchema } from "@campus/shared";
import { AppError, getClientKey, handleRouteError, ok, parseJson, rateLimit } from "@/lib/api";
import { createSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const input = await parseJson(request, registerSchema);
    rateLimit(`register:${getClientKey(request)}`, 8, 10 * 60 * 1000);
    const db = getDb();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
    if (existing[0]) throw new AppError("该邮箱已注册，请直接登录", 409);

    const codeRows = await db
      .select()
      .from(verificationCodes)
      .where(
        and(
          eq(verificationCodes.email, input.email),
          eq(verificationCodes.purpose, "register"),
          eq(verificationCodes.code, input.code),
          isNull(verificationCodes.usedAt),
          gt(verificationCodes.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(verificationCodes.createdAt))
      .limit(1);
    const codeRow = codeRows[0];
    if (!codeRow) throw new AppError("验证码不正确或已过期，请重新获取", 422);

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = randomUUID();
    await db.transaction(async (tx) => {
      await tx
        .update(verificationCodes)
        .set({ usedAt: new Date() })
        .where(eq(verificationCodes.id, codeRow.id));
      await tx.insert(users).values({
        id: userId,
        email: input.email,
        passwordHash,
        name: input.name,
        school: CAMPUS_NAME,
        verificationStatus: "unverified",
      });
    });
    await createSession(userId);
    return ok({ id: userId, name: input.name, email: input.email }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}