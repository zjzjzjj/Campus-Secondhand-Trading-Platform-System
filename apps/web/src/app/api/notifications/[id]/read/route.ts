import { and, eq } from "drizzle-orm";
import { getDb, notifications } from "@campus/db";
import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    await getDb()
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
    return ok({ read: true });
  } catch (error) {
    return handleRouteError(error);
  }
}