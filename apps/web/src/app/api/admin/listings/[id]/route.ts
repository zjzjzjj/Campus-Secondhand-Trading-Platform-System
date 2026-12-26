import { and, eq } from "drizzle-orm";
import { getDb, listings } from "@campus/db";
import { adminListingSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiAdmin } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { writeAudit } from "@/lib/admin";
import { notify } from "@/lib/notifications";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = requireApiAdmin(await getCurrentUser());
    const { id } = await params;
    const input = await parseJson(request, adminListingSchema);
    const db = getDb();
    const rows = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
    const listing = rows[0];
    if (!listing) throw new AppError("商品不存在", 404);
    const remove = input.action === "remove";
    if (!remove && listing.soldAt) throw new AppError("已卖出的商品不能恢复上架", 409);
    if (!remove && !["removed", "draft"].includes(listing.status)) {
      throw new AppError("当前状态无需恢复", 400);
    }
    const [result] = await db
      .update(listings)
      .set({ status: remove ? "removed" : "active", publishedAt: remove ? listing.publishedAt : (listing.publishedAt ?? new Date()) })
      .where(and(eq(listings.id, id), eq(listings.status, listing.status)));
    if (!result.affectedRows) throw new AppError("商品状态已变更，请刷新", 409);
    await writeAudit(
      admin.id,
      remove ? "remove_listing" : "restore_listing",
      "listing",
      id,
      input.note || (remove ? "管理员下架违规商品" : "管理员恢复商品"),
    );
    await notify({
      userId: listing.sellerId,
      type: "system",
      title: remove ? "你的商品已被下架" : "你的商品已恢复上架",
      body: remove
        ? `「${listing.title}」因 ${input.note || "违反校园集市规范"} 被下架，如有疑问可联系管理员。`
        : `「${listing.title}」已恢复上架。`,
      link: "/me/listings",
    });
    return ok({ id, status: remove ? "removed" : "active" });
  } catch (error) {
    return handleRouteError(error);
  }
}