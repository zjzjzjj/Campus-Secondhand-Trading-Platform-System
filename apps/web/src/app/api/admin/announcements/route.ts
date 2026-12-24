import { getDb, announcements } from "@campus/db";
import { announcementInputSchema } from "@campus/shared";
import { handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const input = await parseJson(request, announcementInputSchema);
    const result = await getDb().insert(announcements).values(input);
    return ok({ id: Number(result[0]?.insertId ?? 0) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}