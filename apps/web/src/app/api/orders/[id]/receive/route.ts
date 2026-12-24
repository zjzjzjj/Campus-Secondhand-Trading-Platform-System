import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { receivePurchaseOrder } from "@/lib/orders";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    await receivePurchaseOrder(user, id);
    return ok({ id, status: "completed" });
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";