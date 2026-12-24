import { categories, getDb } from "@campus/db";
import { categoryInputSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const input = await parseJson(request, categoryInputSchema);
    const db = getDb();
    const all = await db.select().from(categories);
    let icon = input.icon || "Package";
    let color = input.color;
    if (input.parentId !== null) {
      const parent = all.find((item) => item.id === input.parentId);
      if (!parent) throw new AppError("父级分类不存在", 422);
      if (!input.icon || input.icon === "Package") icon = parent.icon;
      if (input.color === "#E8F0E8") color = parent.color;
    }
    const maxSort = Math.max(
      0,
      ...all.filter((item) => item.parentId === input.parentId).map((item) => item.sortOrder),
    );
    const id = await db.insert(categories).values({
      name: input.name,
      slug: `custom-${Date.now().toString(36)}`,
      parentId: input.parentId,
      icon,
      color,
      sortOrder: maxSort + 1,
    });
    return ok({ id: Number(id[0]?.insertId ?? 0) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}