import { desc, eq } from "drizzle-orm";
import { campusVerifications, getDb, users } from "@campus/db";
import { handleRouteError, ok, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    await requireApiAdmin(await getCurrentUser());
    const status = new URL(request.url).searchParams.get("status");
    const query = getDb()
      .select({
        id: campusVerifications.id,
        userId: campusVerifications.userId,
        school: campusVerifications.school,
        studentNo: campusVerifications.studentNo,
        note: campusVerifications.note,
        status: campusVerifications.status,
        createdAt: campusVerifications.createdAt,
        userName: users.name,
        userEmail: users.email,
      })
      .from(campusVerifications)
      .innerJoin(users, eq(campusVerifications.userId, users.id))
      .orderBy(desc(campusVerifications.createdAt))
      .limit(100);
    const rows = status === "pending" ? await query.where(eq(campusVerifications.status, "pending")) : await query;
    return ok({ verifications: rows });
  } catch (error) {
    return handleRouteError(error);
  }
}