import { eq } from "drizzle-orm";
import { z } from "zod";
import { categories, getDb } from "@campus/db";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const schema = z.object({ isActive: z.boolean() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) throw new AppError("分类不存在", 404);
    const input = await parseJson(request, schema);
    const result = await getDb().update(categories).set({ isActive: input.isActive }).where(eq(categories.id, id));
    const affected = (result[0] as unknown as { affectedRows?: number })?.affectedRows ?? 0;
    if (!affected) throw new AppError("分类不存在", 404);
    return ok({ id, isActive: input.isActive });
  } catch (error) {
    return handleRouteError(error);
  }
}