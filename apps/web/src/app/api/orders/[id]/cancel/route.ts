import { z } from "zod";
import { handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { cancelMeetupOrder } from "@/lib/orders";

const schema = z.object({ reason: z.string().trim().max(200).optional().default("") });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const { reason } = schema.parse(body ?? {});
    await cancelMeetupOrder(user, id, reason);
    return ok({ id, status: "cancelled" });
  } catch (error) {
    return handleRouteError(error);
  }
}