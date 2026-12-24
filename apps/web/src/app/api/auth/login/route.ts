import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, users } from "@campus/db";
import { loginSchema } from "@campus/shared";
import { AppError, getClientKey, handleRouteError, ok, parseJson, rateLimit } from "@/lib/api";
import { createSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const input = await parseJson(request, loginSchema);
    rateLimit(`login:${getClientKey(request)}:${input.email}`, 10, 10 * 60 * 1000);
    const rows = await getDb().select().from(users).where(eq(users.email, input.email)).limit(1);
    const user = rows[0];
    if (!user) throw new AppError("邮箱或密码不正确", 401);
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) throw new AppError("邮箱或密码不正确", 401);
    if (user.status === "banned") throw new AppError("账号已被限制，如有疑问请联系管理员", 403);
    await createSession(user.id);
    return ok({
      id: user.id,
      name: user.name,
      role: user.role,
      verificationStatus: user.verificationStatus,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}