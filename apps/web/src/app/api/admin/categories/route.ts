import { sql } from "drizzle-orm";
import { categories, getDb } from "@campus/db";
import { categoryInputSchema } from "@campus/shared";
import { handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const input = await parseJson(request, categoryInputSchema);
    const db = getDb();
    const maxRows = await db.select({ max: sql<number>`coalesce(max(sort_order), 0)` }).from(categories);
    const id = await db.insert(categories).values({
      name: input.name,
      slug: `custom-${Date.now().toString(36)}`,
      icon: input.icon || "Package",
      color: input.color,
      sortOrder: Number(maxRows[0]?.max ?? 0) + 1,
    });
    return ok({ id: Number(id[0]?.insertId ?? 0) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}