import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { categories, getDb, listingImages, listings, sensitiveWords } from "@campus/db";
import { containsSensitiveWord, listingInputSchema, yuanToCents } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getListingCards } from "@/lib/listings";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const user = await getCurrentUser();
    const data = await getListingCards(
      {
        q: url.searchParams.get("q") ?? undefined,
        category: url.searchParams.get("category") ?? undefined,
        condition: url.searchParams.get("condition") ?? undefined,
        area: url.searchParams.get("area") ?? undefined,
        sort: (url.searchParams.get("sort") as "latest" | undefined) ?? "latest",
        page: Number(url.searchParams.get("page") ?? 1) || 1,
      },
      user?.id,
    );
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

function assertImageUrls(urls: string[]) {
  for (const url of urls) {
    if (!/^(\/api\/files\/|\/demo\/|https?:\/\/)/.test(url)) {
      throw new AppError("图片地址不合法，请重新上传", 422);
    }
  }
}

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法发布商品", 403);
    if (user.verificationStatus !== "verified") throw new AppError("完成校园认证后才能发布闲置", 403);
    const input = await parseJson(request, listingInputSchema);
    assertImageUrls(input.imageUrls);

    const db = getDb();
    const allCategories = await db
      .select({ id: categories.id, parentId: categories.parentId, isActive: categories.isActive })
      .from(categories);
    const category = allCategories.find((item) => item.id === input.categoryId);
    const isLeaf = !allCategories.some((item) => item.parentId === input.categoryId);
    if (!category || !category.isActive || !isLeaf) throw new AppError("请选择具体的子分类，例如「数码电子 / 手机」", 422);

    const words = await db.select({ word: sensitiveWords.word }).from(sensitiveWords);
    const matchedWord = containsSensitiveWord(
      `${input.title} ${input.description}`,
      words.map((item) => item.word),
    );
    if (matchedWord) throw new AppError(`内容包含敏感词「${matchedWord}」，请修改后再发布`, 422);

    const id = randomUUID();
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx.insert(listings).values({
        id,
        sellerId: user.id,
        categoryId: input.categoryId,
        title: input.title,
        description: input.description,
        priceCents: yuanToCents(input.priceYuan),
        originalPriceCents: input.originalPriceYuan === null ? null : yuanToCents(input.originalPriceYuan),
        condition: input.condition,
        campusArea: input.campusArea,
        meetupSpot: input.meetupSpot,
        isNegotiable: input.isNegotiable,
        status: input.status,
        publishedAt: input.status === "active" ? now : null,
      });
      await tx.insert(listingImages).values(
        input.imageUrls.map((url, index) => ({
          id: randomUUID(),
          listingId: id,
          url,
          sortOrder: index,
        })),
      );
    });
    return ok({ id, status: input.status }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";