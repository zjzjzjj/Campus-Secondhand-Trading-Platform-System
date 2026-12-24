import { reviewSchema } from "@campus/shared";
import { handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { reviewMeetupOrder } from "@/lib/orders";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, reviewSchema);
    await reviewMeetupOrder(user, id, input);
    return ok({ id, reviewed: true }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}