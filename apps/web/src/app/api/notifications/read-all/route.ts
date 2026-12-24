import { and, eq, isNull } from "drizzle-orm";
import { getDb, notifications } from "@campus/db";
import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
  try {
    const user = requireApiUser(await getCurrentUser());
    await getDb()
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return ok({ read: true });
  } catch (error) {
    return handleRouteError(error);
  }
}