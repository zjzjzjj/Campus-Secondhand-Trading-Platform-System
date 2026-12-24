import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { markConversationRead } from "@/lib/chat";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    await markConversationRead(id, user.id);
    return ok({ read: true });
  } catch (error) {
    return handleRouteError(error);
  }
}