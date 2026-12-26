import { and, eq } from "drizzle-orm";
import { categories, getDb, listingImages, listings, sensitiveWords } from "@campus/db";
import {
  canEditListing,
  containsSensitiveWord,
  listingInputSchema,
  yuanToCents,
} from "@campus/shared";
import { z } from "zod";
import { AppError, handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

const actionSchema = z.object({
  action: z.enum(["publish", "delist", "restore", "delete_draft"]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const db = getDb();
    const rows = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
    const listing = rows[0];
    if (!listing) throw new AppError("商品不存在", 404);
    const isOwner = listing.sellerId === user.id;
    const isAdmin = user.role === "admin";
    if (!isOwner && !isAdmin) throw new AppError("无权编辑这件商品", 403);

    const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!raw) throw new AppError("请求格式不正确", 400);

    if (listing.soldAt) throw new AppError("已卖出的商品不能再编辑或上架", 409);
    if (typeof raw.action === "string") {
      const { action } = actionSchema.parse(raw);
      if (action === "delete_draft") {
        if (listing.status !== "draft") throw new AppError("只能删除草稿状态的闲置", 409);
        const [result] = await db.delete(listings).where(and(eq(listings.id, id), eq(listings.status, listing.status)));
        if (!result.affectedRows) throw new AppError("商品状态已变更，请刷新", 409);
        return ok({ deleted: true });
      }
      if (action === "publish" || action === "restore") {
        if (user.status === "banned") throw new AppError("账号已被限制", 403);
        if (user.verificationStatus !== "verified") throw new AppError("请先完成校园认证", 403);
        if (action === "publish" && listing.status !== "draft") throw new AppError("当前状态无法发布", 409);
        if (action === "restore" && listing.status !== "removed") throw new AppError("当前状态无法重新上架", 409);
        const [result] = await db
          .update(listings)
          .set({ status: "active", publishedAt: listing.publishedAt ?? new Date() })
          .where(and(eq(listings.id, id), eq(listings.status, listing.status)));
        if (!result.affectedRows) throw new AppError("商品状态已变更，请刷新", 409);
        return ok({ id, status: "active" });
      }
      if (action === "delist") {
        if (!["active", "draft"].includes(listing.status)) {
          throw new AppError("交易中的商品不能直接下架，请先处理交易订单", 409);
        }
        const [result] = await db.update(listings).set({ status: "removed" }).where(and(eq(listings.id, id), eq(listings.status, listing.status)));
        if (!result.affectedRows) throw new AppError("商品状态已变更，请刷新", 409);
        return ok({ id, status: "removed" });
      }
    }

    if (!canEditListing(listing.status, { isOwner, isAdmin })) {
      throw new AppError("已卖出的商品不能再编辑", 409);
    }
    if (listing.status === "reserved") throw new AppError("有面交订单进行中，暂时不能编辑商品", 409);
    if (user.status === "banned") throw new AppError("账号已被限制", 403);
    if (!isAdmin && user.verificationStatus !== "verified") throw new AppError("请先完成校园认证", 403);

    const input = listingInputSchema.parse(raw);
    for (const url of input.imageUrls) {
      if (!/^(\/api\/files\/|\/demo\/|https?:\/\/)/.test(url)) throw new AppError("图片地址不合法", 422);
    }
    const allCategories = await db
      .select({ id: categories.id, parentId: categories.parentId, isActive: categories.isActive })
      .from(categories);
    const category = allCategories.find((item) => item.id === input.categoryId);
    const isLeaf = !allCategories.some((item) => item.parentId === input.categoryId);
    if (!category || !category.isActive || !isLeaf) throw new AppError("请选择具体的子分类，例如「数码电子 / 手机」", 422);
    const words = await db.select({ word: sensitiveWords.word }).from(sensitiveWords);
    const matched = containsSensitiveWord(`${input.title} ${input.description}`, words.map((w) => w.word));
    if (matched) throw new AppError(`内容包含敏感词「${matched}」，请修改后再保存`, 422);

    let nextStatus: typeof listing.status = listing.status;
    if (isAdmin) nextStatus = input.status === "active" ? "active" : listing.status;
    else if (listing.status === "draft") nextStatus = input.status;
    else if (listing.status === "removed") nextStatus = input.status === "active" ? "active" : "removed";
    else nextStatus = "active";

    await db.transaction(async (tx) => {
      const [current] = await tx.select({ status: listings.status }).from(listings).where(eq(listings.id, id)).for("update");
      if (current?.status !== listing.status) throw new AppError("商品状态已变更，请刷新", 409);
      await tx
        .update(listings)
        .set({
          title: input.title,
          description: input.description,
          categoryId: input.categoryId,
          priceCents: yuanToCents(input.priceYuan),
          originalPriceCents: input.originalPriceYuan === null ? null : yuanToCents(input.originalPriceYuan),
          condition: input.condition,
          campusArea: input.campusArea,
          meetupSpot: input.meetupSpot,
          isNegotiable: input.isNegotiable,
          status: nextStatus,
          publishedAt: nextStatus === "active" ? (listing.publishedAt ?? new Date()) : listing.publishedAt,
        })
        .where(and(eq(listings.id, id), eq(listings.status, listing.status)));
      await tx.delete(listingImages).where(eq(listingImages.listingId, id));
      await tx.insert(listingImages).values(
        input.imageUrls.map((url, index) => ({
          id: crypto.randomUUID(),
          listingId: id,
          url,
          sortOrder: index,
        })),
      );
    });
    return ok({ id, status: nextStatus });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const db = getDb();
    const rows = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
    const listing = rows[0];
    if (!listing) throw new AppError("商品不存在", 404);
    if (listing.sellerId !== user.id && user.role !== "admin") throw new AppError("无权下架这件商品", 403);
    if (["reserved", "sold"].includes(listing.status)) {
      throw new AppError("交易中或已卖出的商品不能删除", 409);
    }
    const [result] = await db
      .update(listings)
      .set({ status: "removed" })
      .where(and(eq(listings.id, id), eq(listings.status, listing.status)));
    if (!result.affectedRows) throw new AppError("商品状态已变更，请刷新", 409);
    return ok({ id, status: "removed" });
  } catch (error) {
    return handleRouteError(error);
  }
}