import { walletRechargeSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { rechargeWallet } from "@/lib/wallet";

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法充值", 403);
    rateLimit(`wallet-recharge:${user.id}`, 20, 10 * 60 * 1000);
    const input = await parseJson(request, walletRechargeSchema);
    const result = await rechargeWallet(user.id, input.amountYuan);
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";