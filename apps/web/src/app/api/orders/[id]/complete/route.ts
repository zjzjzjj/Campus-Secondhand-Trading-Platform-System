import { handoverCodeSchema } from "@campus/shared";
import { handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { completeMeetupOrder } from "@/lib/orders";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, handoverCodeSchema);
    await completeMeetupOrder(user, id, input.code);
    return ok({ id, status: "completed" });
  } catch (error) {
    return handleRouteError(error);
  }
}