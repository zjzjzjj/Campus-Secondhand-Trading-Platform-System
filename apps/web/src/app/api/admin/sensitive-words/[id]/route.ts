import { eq } from "drizzle-orm";
import { getDb, sensitiveWords } from "@campus/db";
import { handleRouteError, ok, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const id = Number((await params).id);
    await getDb().delete(sensitiveWords).where(eq(sensitiveWords.id, id));
    return ok({ id, deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}