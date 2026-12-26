import { z } from "zod";
import { handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { handleRefund } from "@/lib/orders";

const schema = z.object({
  action: z.enum(["refund", "request", "approve", "decline", "withdraw", "escalate", "resolve_refund", "resolve_resume"]),
  reason: z.string().trim().max(200, "原因最多 200 字").optional(),
  requestedAt: z.string().datetime().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const status = await handleRefund(user, id, await parseJson(request, schema));
    return ok({ id, status });
  } catch (error) {
    return handleRouteError(error);
  }
}
