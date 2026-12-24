import { z } from "zod";
import { AppError, handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { findOrCreateConversation } from "@/lib/chat";

const schema = z.object({ listingId: z.string().min(1) });

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制", 403);
    const input = await parseJson(request, schema);
    const result = await findOrCreateConversation(user.id, input.listingId);
    if ("error" in result && result.error) throw new AppError(result.error, result.status);
    if (!result.conversation) throw new AppError("无法发起会话", 500);
    return ok({ id: result.conversation.id });
  } catch (error) {
    return handleRouteError(error);
  }
}