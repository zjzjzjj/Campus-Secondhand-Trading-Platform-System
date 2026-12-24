import { orderCreateSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { createMeetupOrder, getOrdersForUser } from "@/lib/orders";

export async function GET() {
  try {
    const user = requireApiUser(await getCurrentUser());
    return ok({ orders: await getOrdersForUser(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制", 403);
    const input = await parseJson(request, orderCreateSchema);
    const id = await createMeetupOrder(user, input);
    return ok({ id }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}