import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { confirmMeetupOrder } from "@/lib/orders";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    await confirmMeetupOrder(user, id);
    return ok({ id, status: "confirmed" });
  } catch (error) {
    return handleRouteError(error);
  }
}