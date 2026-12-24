import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { rejectMeetupOrder } from "@/lib/orders";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    await rejectMeetupOrder(user, id);
    return ok({ id, status: "cancelled" });
  } catch (error) {
    return handleRouteError(error);
  }
}