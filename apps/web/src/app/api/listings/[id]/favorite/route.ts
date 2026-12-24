import { and, eq, sql } from "drizzle-orm";
import { favorites, getDb, listings } from "@campus/db";
import { AppError, handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const rows = await tx.select().from(listings).where(eq(listings.id, id)).for("update");
      const listing = rows[0];
      if (!listing || listing.status === "removed" || listing.status === "draft") {
        throw new AppError("商品不存在或已下架", 404);
      }
      if (listing.sellerId === user.id) throw new AppError("不能收藏自己发布的商品", 400);
      const existing = await tx
        .select({ listingId: favorites.listingId })
        .from(favorites)
        .where(and(eq(favorites.userId, user.id), eq(favorites.listingId, id)))
        .limit(1);
      if (existing[0]) {
        await tx.delete(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.listingId, id)));
        await tx
          .update(listings)
          .set({ favoriteCount: sql`greatest(${listings.favoriteCount} - 1, 0)` })
          .where(eq(listings.id, id));
        return { favorited: false, count: Math.max(0, listing.favoriteCount - 1) };
      }
      await tx.insert(favorites).values({ userId: user.id, listingId: id });
      await tx
        .update(listings)
        .set({ favoriteCount: sql`${listings.favoriteCount} + 1` })
        .where(eq(listings.id, id));
      return { favorited: true, count: listing.favoriteCount + 1 };
    });
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}