import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb, users, verificationCodes } from "@campus/db";
import { sendCodeSchema, APP_NAME } from "@campus/shared";
import { AppError, getClientKey, handleRouteError, ok, parseJson, rateLimit } from "@/lib/api";
import { randomCode } from "@/lib/auth";
import { sendVerificationCode } from "@/lib/mail";

export async function POST(request: Request) {
  try {
    const input = await parseJson(request, sendCodeSchema);
    rateLimit(`send-code:${getClientKey(request)}:${input.email}`, 5, 10 * 60 * 1000);
    const db = getDb();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
    if (existing[0]) throw new AppError("该邮箱已注册，请直接登录", 409);

    const recent = await db
      .select({ createdAt: verificationCodes.createdAt })
      .from(verificationCodes)
      .where(and(eq(verificationCodes.email, input.email), eq(verificationCodes.purpose, input.purpose)))
      .orderBy(desc(verificationCodes.createdAt))
      .limit(1);
    if (recent[0] && Date.now() - recent[0].createdAt.getTime() < 30 * 1000) {
      throw new AppError("验证码发送太频繁，请 30 秒后再试", 429);
    }

    const code = randomCode(6);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await db
      .update(verificationCodes)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(verificationCodes.email, input.email),
          eq(verificationCodes.purpose, input.purpose),
          isNull(verificationCodes.usedAt),
          gt(verificationCodes.expiresAt, new Date()),
        ),
      );
    await db.insert(verificationCodes).values({
      id: randomUUID(),
      email: input.email,
      code,
      purpose: input.purpose,
      expiresAt,
    });
    const { devCode } = await sendVerificationCode(input.email, code);
    const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
    return ok({
      expiresInSeconds: 600,
      demoMode,
      devCode: demoMode ? (devCode ?? code) : null,
      message: `验证码已发送至 ${input.email}，10 分钟内有效`,
      appName: APP_NAME,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}