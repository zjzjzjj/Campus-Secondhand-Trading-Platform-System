import { purchaseOrderSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { purchaseListing } from "@/lib/orders";

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法购买", 403);
    rateLimit(`order-purchase:${user.id}`, 20, 10 * 60 * 1000);
    const input = await parseJson(request, purchaseOrderSchema);
    const result = await purchaseListing(user, input);
    return ok(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";