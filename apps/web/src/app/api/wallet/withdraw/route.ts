import { walletWithdrawSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { withdrawWallet } from "@/lib/wallet";

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法提现", 403);
    rateLimit(`wallet-withdraw:${user.id}`, 20, 10 * 60 * 1000);
    const input = await parseJson(request, walletWithdrawSchema);
    const result = await withdrawWallet(user.id, input.amountYuan);
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";