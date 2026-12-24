import "server-only";
import { and, asc, desc, eq, inArray, like, ne, or, sql, type SQL } from "drizzle-orm";
import {
  categories,
  favorites,
  getDb,
  listingImages,
  listings,
  recentViews,
  users,
} from "@campus/db";
import type { ListingCondition, ListingSort } from "@campus/shared";
import { PAGE_SIZE, getCategorySubtreeIds } from "@campus/shared";
import { getReputationsForUsers, getUserReputation } from "./reputation";

export type ListingCardData = {
  id: string;
  title: string;
  priceCents: number;
  originalPriceCents: number | null;
  condition: ListingCondition;
  campusArea: string;
  meetupSpot: string;
  status: "draft" | "active" | "reserved" | "sold" | "removed";
  viewCount: number;
  favoriteCount: number;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  categoryColor: string;
  categoryIcon: string;
  categoryParentId: number | null;
  sellerId: string;
  sellerName: string;
  sellerVerification: "unverified" | "pending" | "verified" | "rejected";
  sellerCredit: number;
  sellerRating: number;
  sellerReviewCount: number;
  imageUrl: string | null;
  isFavorited: boolean;
};

export type ListingFilters = {
  q?: string;
  category?: string;
  condition?: string;
  area?: string;
  sort?: ListingSort;
  page?: number;
  pageSize?: number;
  includeAllStatuses?: boolean;
};

function imageUrlSubquery() {
  return sql<string | null>`(select li.url from listing_images li where li.listing_id = ${listings.id} order by li.sort_order asc limit 1)`;
}

function baseSelect() {
  return {
    id: listings.id,
    title: listings.title,
    priceCents: listings.priceCents,
    originalPriceCents: listings.originalPriceCents,
    condition: listings.condition,
    campusArea: listings.campusArea,
    meetupSpot: listings.meetupSpot,
    status: listings.status,
    viewCount: listings.viewCount,
    favoriteCount: listings.favoriteCount,
    createdAt: listings.createdAt,
    updatedAt: listings.updatedAt,
    publishedAt: listings.publishedAt,
    categoryId: categories.id,
    categoryName: categories.name,
    categorySlug: categories.slug,
    categoryColor: categories.color,
    categoryIcon: categories.icon,
    categoryParentId: categories.parentId,
    sellerId: users.id,
    sellerName: users.name,
    sellerVerification: users.verificationStatus,
    sellerCredit: users.creditScore,
    imageUrl: imageUrlSubquery(),
  };
}

type ListingCardBase = Omit<ListingCardData, "isFavorited" | "sellerRating" | "sellerReviewCount">;

async function decorateListingCards(rows: ListingCardBase[], viewerId?: string | null): Promise<ListingCardData[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const sellerIds = Array.from(new Set(rows.map((row) => row.sellerId)));
  const [favRows, reputations] = await Promise.all([
    viewerId
      ? getDb()
          .select({ listingId: favorites.listingId })
          .from(favorites)
          .where(and(eq(favorites.userId, viewerId), inArray(favorites.listingId, ids)))
      : Promise.resolve([]),
    getReputationsForUsers(sellerIds),
  ]);
  const favSet = new Set(favRows.map((row) => row.listingId));
  return rows.map((row) => {
    const rep = reputations.get(row.sellerId)?.seller;
    return {
      ...row,
      isFavorited: favSet.has(row.id),
      sellerRating: rep?.rating ?? 0,
      sellerReviewCount: rep?.count ?? 0,
    };
  });
}

export async function getCategories(activeOnly = true) {
  const query = getDb().select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
  if (activeOnly) return query.where(eq(categories.isActive, true));
  return query;
}

export async function getListingCards(
  filters: ListingFilters,
  viewerId?: string | null,
): Promise<{ items: ListingCardData[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const db = getDb();
  const pageSize = filters.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);
  const keyword = filters.q?.trim() ?? "";

  const baseConditions: SQL[] = [];
  if (!filters.includeAllStatuses) baseConditions.push(eq(listings.status, "active"));
  if (filters.category) {
    const allCategories = await getCategories(true);
    const matched = allCategories.find((item) => item.slug === filters.category);
    if (matched) {
      const subtreeIds = getCategorySubtreeIds(allCategories, matched.id);
      baseConditions.push(inArray(listings.categoryId, subtreeIds));
    } else {
      baseConditions.push(sql`1 = 0`);
    }
  }
  if (filters.condition) baseConditions.push(eq(listings.condition, filters.condition as ListingCondition));
  if (filters.area) baseConditions.push(eq(listings.campusArea, filters.area));

  const orderBy = (() => {
    switch (filters.sort) {
      case "price_asc":
        return [asc(listings.priceCents), desc(listings.createdAt)];
      case "price_desc":
        return [desc(listings.priceCents), desc(listings.createdAt)];
      case "hot":
        return [desc(listings.viewCount), desc(listings.createdAt)];
      default:
        return [desc(listings.publishedAt), desc(listings.createdAt)];
    }
  })();

  const run = async (where: SQL | undefined) => {
    const whereClause = where ? and(where, eq(categories.isActive, true)) : eq(categories.isActive, true);
    const [countRows, rows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(listings)
        .innerJoin(categories, eq(listings.categoryId, categories.id))
        .innerJoin(users, eq(listings.sellerId, users.id))
        .where(whereClause),
      db
        .select(baseSelect())
        .from(listings)
        .innerJoin(categories, eq(listings.categoryId, categories.id))
        .innerJoin(users, eq(listings.sellerId, users.id))
        .where(whereClause)
        .orderBy(...orderBy)
        .limit(pageSize)
        .offset((page - 1) * pageSize),
    ]);
    return { total: Number(countRows[0]?.count ?? 0), rows };
  };

  let result;
  if (keyword) {
    const matchCondition = sql`match(${listings.title}, ${listings.description}) against (${keyword} in natural language mode)`;
    result = await run(and(...baseConditions, matchCondition));
    if (result.total === 0) {
      const fallback = or(like(listings.title, `%${keyword}%`), like(listings.description, `%${keyword}%`))!;
      result = await run(and(...baseConditions, fallback));
    }
  } else {
    result = await run(and(...baseConditions));
  }

  const items = await decorateListingCards(result.rows as ListingCardBase[], viewerId);
  return {
    items,
    total: result.total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(result.total / pageSize)),
  };
}

export async function getListingDetail(id: string) {
  const db = getDb();
  const rows = await db
    .select({
      id: listings.id,
      title: listings.title,
      description: listings.description,
      priceCents: listings.priceCents,
      originalPriceCents: listings.originalPriceCents,
      condition: listings.condition,
      campusArea: listings.campusArea,
      meetupSpot: listings.meetupSpot,
      status: listings.status,
      viewCount: listings.viewCount,
      favoriteCount: listings.favoriteCount,
      isNegotiable: listings.isNegotiable,
      publishedAt: listings.publishedAt,
      soldAt: listings.soldAt,
      createdAt: listings.createdAt,
      categoryId: categories.id,
      categoryName: categories.name,
      categorySlug: categories.slug,
      categoryColor: categories.color,
      categoryIcon: categories.icon,
      categoryParentId: categories.parentId,
      sellerId: users.id,
      sellerName: users.name,
      sellerAvatar: users.avatarUrl,
      sellerBio: users.bio,
      sellerCampusArea: users.campusArea,
      sellerVerification: users.verificationStatus,
      sellerCredit: users.creditScore,
      sellerCreatedAt: users.createdAt,
    })
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(eq(listings.id, id))
    .limit(1);
  const listing = rows[0];
  if (!listing) return null;

  const [images, reputation, sellerSoldRows, sellerListingsRows] = await Promise.all([
    db.select().from(listingImages).where(eq(listingImages.listingId, id)).orderBy(asc(listingImages.sortOrder)),
    getUserReputation(listing.sellerId),
    db
      .select({ count: sql<number>`count(*)` })
      .from(listings)
      .where(and(eq(listings.sellerId, listing.sellerId), eq(listings.status, "sold"))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(listings)
      .where(and(eq(listings.sellerId, listing.sellerId), eq(listings.status, "active"))),
  ]);

  return {
    ...listing,
    images,
    sellerReputation: reputation,
    sellerRating: reputation.seller.rating,
    sellerReviewCount: reputation.seller.count,
    sellerSoldCount: Number(sellerSoldRows[0]?.count ?? 0),
    sellerActiveCount: Number(sellerListingsRows[0]?.count ?? 0),
  };
}

export type ListingDetail = NonNullable<Awaited<ReturnType<typeof getListingDetail>>>;

export async function getListingImages(listingId: string) {
  return getDb()
    .select()
    .from(listingImages)
    .where(eq(listingImages.listingId, listingId))
    .orderBy(asc(listingImages.sortOrder));
}

export async function isFavorited(userId: string, listingId: string) {
  const rows = await getDb()
    .select({ listingId: favorites.listingId })
    .from(favorites)
    .where(and(eq(favorites.userId, userId), eq(favorites.listingId, listingId)))
    .limit(1);
  return rows.length > 0;
}

export async function getFavoriteListings(userId: string) {
  const rows = await getDb()
    .select(baseSelect())
    .from(favorites)
    .innerJoin(listings, eq(favorites.listingId, listings.id))
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(and(eq(favorites.userId, userId), ne(listings.status, "removed")))
    .orderBy(desc(favorites.createdAt));
  return decorateListingCards(rows as ListingCardBase[], userId);
}

export async function getSimilarListings(listing: { id: string; categoryId: number }, limit = 4) {
  const rows = await getDb()
    .select(baseSelect())
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(
      and(
        eq(listings.status, "active"),
        eq(listings.categoryId, listing.categoryId),
        ne(listings.id, listing.id),
      ),
    )
    .orderBy(desc(listings.publishedAt))
    .limit(limit);
  return decorateListingCards(rows as ListingCardBase[], null);
}

export async function getUserActiveListingCards(sellerId: string, viewerId?: string | null) {
  const rows = await getDb()
    .select(baseSelect())
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(and(eq(listings.sellerId, sellerId), eq(listings.status, "active")))
    .orderBy(desc(listings.publishedAt), desc(listings.createdAt));
  return decorateListingCards(rows as ListingCardBase[], viewerId);
}

export async function getSellerListings(sellerId: string) {
  const rows = await getDb()
    .select(baseSelect())
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(eq(listings.sellerId, sellerId))
    .orderBy(desc(listings.updatedAt));
  return decorateListingCards(rows as ListingCardBase[], sellerId);
}

export async function recordListingView(listingId: string, viewerId?: string | null) {
  const db = getDb();
  await db
    .update(listings)
    .set({ viewCount: sql`${listings.viewCount} + 1` })
    .where(eq(listings.id, listingId));
  if (viewerId) {
    await db
      .insert(recentViews)
      .values({ userId: viewerId, listingId, viewedAt: new Date() })
      .onDuplicateKeyUpdate({ set: { viewedAt: new Date() } });
  }
}