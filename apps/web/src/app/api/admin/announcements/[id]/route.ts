import { eq } from "drizzle-orm";
import { z } from "zod";
import { announcements, getDb } from "@campus/db";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const schema = z.object({ isActive: z.boolean() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const id = Number((await params).id);
    const input = await parseJson(request, schema);
    const result = await getDb().update(announcements).set({ isActive: input.isActive }).where(eq(announcements.id, id));
    if (!((result[0] as unknown as { affectedRows?: number })?.affectedRows ?? 0)) throw new AppError("公告不存在", 404);
    return ok({ id, isActive: input.isActive });
  } catch (error) {
    return handleRouteError(error);
  }
}