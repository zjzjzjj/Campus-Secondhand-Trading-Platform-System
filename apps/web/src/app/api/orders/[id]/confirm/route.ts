import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { confirmOrder } from "@/lib/orders";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const status = await confirmOrder(user, id);
    return ok({ id, status });
  } catch (error) {
    return handleRouteError(error);
  }
}