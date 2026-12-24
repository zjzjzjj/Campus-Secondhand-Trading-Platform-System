import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, like, lt, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import {
  getDb,
  listings,
  postComments,
  postFavorites,
  postImages,
  postLikes,
  posts,
  sensitiveWords,
  userFollows,
  users,
} from "@campus/db";
import {
  POST_CATEGORY_LABEL,
  POST_PAGE_SIZE,
  containsSensitiveWord,
  decodePostCursor,
  encodePostCursor,
  type PostCategory,
  type postInputSchema,
} from "@campus/shared";
import { AppError } from "./api";
import type { SessionUser } from "./auth";
import { notify } from "./notifications";

type PostInput = z.infer<typeof postInputSchema>;

export type CommunityAuthor = {
  id: string;
  name: string;
  avatarUrl: string | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected";
  campusArea: string | null;
};

export type CommunityListingSummary = {
  id: string;
  title: string;
  priceCents: number;
  status: "draft" | "active" | "reserved" | "sold" | "removed";
};

export type CommunityPostCard = {
  id: string;
  title: string;
  category: PostCategory;
  campusArea: string;
  coverUrl: string | null;
  coverWidth: number;
  coverHeight: number;
  imageCount: number;
  likeCount: number;
  favoriteCount: number;
  commentCount: number;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
  author: CommunityAuthor;
  listing: CommunityListingSummary | null;
  isLiked: boolean;
  isFavorited: boolean;
};

export type CommunityPostDetail = CommunityPostCard & {
  content: string;
  images: Array<{ id: string; url: string; width: number; height: number }>;
  authorBio: string | null;
  authorSchool: string | null;
  isFollowingAuthor: boolean;
};

export type CommunityComment = {
  id: string;
  content: string;
  createdAt: Date;
  author: CommunityAuthor;
  canDelete: boolean;
};

export type CommunityFeedFilters = {
  tab?: "discover" | "following";
  category?: string;
  q?: string;
  cursor?: string | null;
  limit?: number;
};

export type CommunityFeedResult = {
  items: CommunityPostCard[];
  nextCursor: string | null;
  hasMore: boolean;
};

type PostRow = {
  id: string;
  authorId: string;
  title: string;
  category: PostCategory;
  campusArea: string;
  listingId: string | null;
  likeCount: number;
  favoriteCount: number;
  commentCount: number;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
  authorName: string;
  authorAvatar: string | null;
  authorVerification: CommunityAuthor["verificationStatus"];
  authorArea: string | null;
  listingTitle: string | null;
  listingPriceCents: number | null;
  listingStatus: CommunityListingSummary["status"] | null;
};

function postSelect() {
  return {
    id: posts.id,
    authorId: posts.authorId,
    title: posts.title,
    category: posts.category,
    campusArea: posts.campusArea,
    listingId: posts.listingId,
    likeCount: posts.likeCount,
    favoriteCount: posts.favoriteCount,
    commentCount: posts.commentCount,
    viewCount: posts.viewCount,
    createdAt: posts.createdAt,
    updatedAt: posts.updatedAt,
    authorName: users.name,
    authorAvatar: users.avatarUrl,
    authorVerification: users.verificationStatus,
    authorArea: users.campusArea,
    listingTitle: listings.title,
    listingPriceCents: listings.priceCents,
    listingStatus: listings.status,
  };
}

function listingFromRow(row: PostRow): CommunityListingSummary | null {
  if (!row.listingId || !row.listingTitle || !row.listingStatus || row.listingStatus === "removed") {
    return null;
  }
  return {
    id: row.listingId,
    title: row.listingTitle,
    priceCents: Number(row.listingPriceCents ?? 0),
    status: row.listingStatus,
  };
}

async function hydratePostCards(rows: PostRow[], viewerId?: string | null): Promise<CommunityPostCard[]> {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((row) => row.id);
  const [imageRows, likedRows, favoriteRows] = await Promise.all([
    db
      .select()
      .from(postImages)
      .where(inArray(postImages.postId, ids))
      .orderBy(asc(postImages.sortOrder), asc(postImages.id)),
    viewerId
      ? db
          .select({ postId: postLikes.postId })
          .from(postLikes)
          .where(and(eq(postLikes.userId, viewerId), inArray(postLikes.postId, ids)))
      : Promise.resolve([]),
    viewerId
      ? db
          .select({ postId: postFavorites.postId })
          .from(postFavorites)
          .where(and(eq(postFavorites.userId, viewerId), inArray(postFavorites.postId, ids)))
      : Promise.resolve([]),
  ]);

  const imagesByPost = new Map<string, typeof imageRows>();
  for (const image of imageRows) {
    const list = imagesByPost.get(image.postId) ?? [];
    list.push(image);
    imagesByPost.set(image.postId, list);
  }
  const likedSet = new Set(likedRows.map((row) => row.postId));
  const favoriteSet = new Set(favoriteRows.map((row) => row.postId));

  return rows.map((row) => {
    const images = imagesByPost.get(row.id) ?? [];
    const cover = images[0];
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      campusArea: row.campusArea,
      coverUrl: cover?.url ?? null,
      coverWidth: cover?.width ?? 1200,
      coverHeight: cover?.height ?? 1600,
      imageCount: images.length,
      likeCount: row.likeCount,
      favoriteCount: row.favoriteCount,
      commentCount: row.commentCount,
      viewCount: row.viewCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      author: {
        id: row.authorId,
        name: row.authorName,
        avatarUrl: row.authorAvatar,
        verificationStatus: row.authorVerification,
        campusArea: row.authorArea,
      },
      listing: listingFromRow(row),
      isLiked: likedSet.has(row.id),
      isFavorited: favoriteSet.has(row.id),
    };
  });
}

export async function getCommunityPosts(
  filters: CommunityFeedFilters,
  viewerId?: string | null,
): Promise<CommunityFeedResult> {
  const db = getDb();
  const limit = Math.min(Math.max(filters.limit ?? POST_PAGE_SIZE, 1), 24);
  const tab = filters.tab === "following" ? "following" : "discover";
  if (tab === "following" && !viewerId) {
    return { items: [], nextCursor: null, hasMore: false };
  }

  const conditions: SQL[] = [eq(posts.status, "published"), eq(users.status, "active")];
  if (filters.category && POST_CATEGORY_LABEL[filters.category]) {
    conditions.push(eq(posts.category, filters.category as PostCategory));
  }
  const keyword = filters.q?.trim().slice(0, 60);
  if (keyword) {
    conditions.push(or(like(posts.title, `%${keyword}%`), like(posts.content, `%${keyword}%`))!);
  }
  if (tab === "following" && viewerId) {
    conditions.push(
      sql`${posts.authorId} in (select uf.following_id from user_follows uf where uf.follower_id = ${viewerId})`,
    );
  }
  const cursor = decodePostCursor(filters.cursor);
  if (cursor) {
    const cursorDate = new Date(cursor.createdAt);
    conditions.push(
      or(
        lt(posts.createdAt, cursorDate),
        and(eq(posts.createdAt, cursorDate), lt(posts.id, cursor.id)),
      )!,
    );
  }

  const rows = await db
    .select(postSelect())
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .leftJoin(listings, eq(posts.listingId, listings.id))
    .where(and(...conditions))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = (hasMore ? rows.slice(0, limit) : rows) as PostRow[];
  const items = await hydratePostCards(pageRows, viewerId);
  const last = pageRows[pageRows.length - 1];
  return {
    items,
    hasMore,
    nextCursor: hasMore && last ? encodePostCursor({ createdAt: last.createdAt.getTime(), id: last.id }) : null,
  };
}

export async function getCommunityPostDetail(
  id: string,
  viewerId?: string | null,
): Promise<CommunityPostDetail | null> {
  const db = getDb();
  const rows = await db
    .select({ ...postSelect(), content: posts.content, authorBio: users.bio, authorSchool: users.school })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .leftJoin(listings, eq(posts.listingId, listings.id))
    .where(and(eq(posts.id, id), eq(posts.status, "published"), eq(users.status, "active")))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const [cards, imageRows, followingRows] = await Promise.all([
    hydratePostCards([row as PostRow], viewerId),
    db
      .select({ id: postImages.id, url: postImages.url, width: postImages.width, height: postImages.height })
      .from(postImages)
      .where(eq(postImages.postId, id))
      .orderBy(asc(postImages.sortOrder), asc(postImages.id)),
    viewerId && viewerId !== row.authorId
      ? db
          .select({ followerId: userFollows.followerId })
          .from(userFollows)
          .where(and(eq(userFollows.followerId, viewerId), eq(userFollows.followingId, row.authorId)))
          .limit(1)
      : Promise.resolve([]),
  ]);
  const card = cards[0];
  if (!card) return null;

  if (viewerId !== row.authorId) {
    await db
      .update(posts)
      .set({ viewCount: sql`${posts.viewCount} + 1` })
      .where(eq(posts.id, id))
      .catch(() => undefined);
  }

  return {
    ...card,
    content: row.content,
    images: imageRows,
    authorBio: row.authorBio,
    authorSchool: row.authorSchool,
    isFollowingAuthor: followingRows.length > 0,
  };
}

export async function getCommunityComments(
  postId: string,
  options: { viewer?: Pick<SessionUser, "id" | "role"> | null; postAuthorId: string },
): Promise<CommunityComment[]> {
  const rows = await getDb()
    .select({
      id: postComments.id,
      content: postComments.content,
      createdAt: postComments.createdAt,
      authorId: postComments.authorId,
      authorName: users.name,
      authorAvatar: users.avatarUrl,
      authorVerification: users.verificationStatus,
      authorArea: users.campusArea,
    })
    .from(postComments)
    .innerJoin(users, eq(postComments.authorId, users.id))
    .where(and(eq(postComments.postId, postId), eq(postComments.status, "visible")))
    .orderBy(desc(postComments.createdAt))
    .limit(100);

  return rows.map((row) => ({
    id: row.id,
    content: row.content,
    createdAt: row.createdAt,
    author: {
      id: row.authorId,
      name: row.authorName,
      avatarUrl: row.authorAvatar,
      verificationStatus: row.authorVerification,
      campusArea: row.authorArea,
    },
    canDelete: Boolean(
      options.viewer &&
        (options.viewer.id === row.authorId ||
          options.viewer.id === options.postAuthorId ||
          options.viewer.role === "admin"),
    ),
  }));
}

export async function getUserCommunityPosts(userId: string, viewerId?: string | null, limit = 24) {
  const rows = await getDb()
    .select(postSelect())
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .leftJoin(listings, eq(posts.listingId, listings.id))
    .where(and(eq(posts.authorId, userId), eq(posts.status, "published"), eq(users.status, "active")))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit);
  return hydratePostCards(rows as PostRow[], viewerId);
}

export type CommunityUserProfile = {
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
    school: string | null;
    campusArea: string | null;
    bio: string | null;
    verificationStatus: CommunityAuthor["verificationStatus"];
    createdAt: Date;
  };
  postCount: number;
  followerCount: number;
  followingCount: number;
  isFollowing: boolean;
  isSelf: boolean;
  posts: CommunityPostCard[];
};

export async function getCommunityUserProfile(
  userId: string,
  viewerId?: string | null,
): Promise<CommunityUserProfile | null> {
  const db = getDb();
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      avatarUrl: users.avatarUrl,
      school: users.school,
      campusArea: users.campusArea,
      bio: users.bio,
      verificationStatus: users.verificationStatus,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.status, "active")))
    .limit(1);
  const user = rows[0];
  if (!user) return null;

  const [postCountRows, followerRows, followingRows, followingCheck, postCards] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(posts)
      .where(and(eq(posts.authorId, userId), eq(posts.status, "published"))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(userFollows)
      .where(eq(userFollows.followingId, userId)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(userFollows)
      .where(eq(userFollows.followerId, userId)),
    viewerId && viewerId !== userId
      ? db
          .select({ followerId: userFollows.followerId })
          .from(userFollows)
          .where(and(eq(userFollows.followerId, viewerId), eq(userFollows.followingId, userId)))
          .limit(1)
      : Promise.resolve([]),
    getUserCommunityPosts(userId, viewerId),
  ]);

  return {
    user,
    postCount: Number(postCountRows[0]?.count ?? 0),
    followerCount: Number(followerRows[0]?.count ?? 0),
    followingCount: Number(followingRows[0]?.count ?? 0),
    isFollowing: followingCheck.length > 0,
    isSelf: viewerId === userId,
    posts: postCards,
  };
}

function assertPostImages(images: PostInput["images"]) {
  for (const image of images) {
    if (!/^(\/api\/files\/|\/demo\/)/.test(image.url)) {
      throw new AppError("图片地址不合法，请重新上传", 422);
    }
  }
}

async function assertSensitiveText(text: string) {
  const rows = await getDb().select({ word: sensitiveWords.word }).from(sensitiveWords);
  const matched = containsSensitiveWord(text, rows.map((row) => row.word));
  if (matched) throw new AppError(`内容包含敏感词「${matched}」，请修改后再发布`, 422);
}

async function assertPostListing(input: PostInput, userId: string) {
  if (!input.listingId) return;
  if (input.category !== "market") {
    throw new AppError("只有「闲置」分类的笔记可以关联商品", 422);
  }
  const rows = await getDb()
    .select({ id: listings.id, sellerId: listings.sellerId, status: listings.status })
    .from(listings)
    .where(eq(listings.id, input.listingId))
    .limit(1);
  const listing = rows[0];
  if (!listing || listing.sellerId !== userId || listing.status !== "active") {
    throw new AppError("只能关联自己正在出售的闲置", 422);
  }
}

export async function createCommunityPost(user: Pick<SessionUser, "id" | "status">, input: PostInput) {
  if (user.status === "banned") throw new AppError("账号已被限制，无法发布笔记", 403);
  assertPostImages(input.images);
  await assertSensitiveText(`${input.title} ${input.content}`);
  await assertPostListing(input, user.id);

  const id = randomUUID();
  await getDb().transaction(async (tx) => {
    await tx.insert(posts).values({
      id,
      authorId: user.id,
      title: input.title,
      content: input.content,
      category: input.category,
      campusArea: input.campusArea,
      listingId: input.listingId,
      status: "published",
    });
    await tx.insert(postImages).values(
      input.images.map((image, index) => ({
        id: randomUUID(),
        postId: id,
        url: image.url,
        width: image.width,
        height: image.height,
        sortOrder: index,
      })),
    );
  });
  return { id };
}

export async function updateCommunityPost(
  userId: string,
  postId: string,
  input: PostInput,
) {
  const db = getDb();
  const rows = await db
    .select({ id: posts.id, authorId: posts.authorId, status: posts.status })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);
  const post = rows[0];
  if (!post) throw new AppError("笔记不存在", 404);
  if (post.authorId !== userId) throw new AppError("只能编辑自己的笔记", 403);
  if (post.status !== "published") throw new AppError("笔记已被隐藏，暂时无法编辑", 403);

  assertPostImages(input.images);
  await assertSensitiveText(`${input.title} ${input.content}`);
  await assertPostListing(input, userId);

  await db.transaction(async (tx) => {
    await tx
      .update(posts)
      .set({
        title: input.title,
        content: input.content,
        category: input.category,
        campusArea: input.campusArea,
        listingId: input.listingId,
      })
      .where(eq(posts.id, postId));
    await tx.delete(postImages).where(eq(postImages.postId, postId));
    await tx.insert(postImages).values(
      input.images.map((image, index) => ({
        id: randomUUID(),
        postId,
        url: image.url,
        width: image.width,
        height: image.height,
        sortOrder: index,
      })),
    );
  });
  return { id: postId };
}

export async function deleteCommunityPost(
  postId: string,
  actor: { id: string; role: "student" | "admin" },
) {
  const db = getDb();
  const rows = await db
    .select({ id: posts.id, authorId: posts.authorId })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);
  const post = rows[0];
  if (!post) throw new AppError("笔记不存在", 404);
  if (post.authorId !== actor.id && actor.role !== "admin") {
    throw new AppError("只能删除自己的笔记", 403);
  }
  await db.delete(posts).where(eq(posts.id, postId));
  return { id: postId, authorId: post.authorId };
}

export async function setPostLike(postId: string, userId: string, liked: boolean) {
  const outcome = await getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ id: posts.id, authorId: posts.authorId, title: posts.title, likeCount: posts.likeCount })
      .from(posts)
      .where(and(eq(posts.id, postId), eq(posts.status, "published")))
      .limit(1)
      .for("update");
    const post = rows[0];
    if (!post) throw new AppError("笔记不存在或已隐藏", 404);

    const existing = await tx
      .select({ postId: postLikes.postId })
      .from(postLikes)
      .where(and(eq(postLikes.postId, postId), eq(postLikes.userId, userId)))
      .limit(1);

    if (liked) {
      if (existing[0]) return { changed: false, likeCount: post.likeCount, authorId: post.authorId, title: post.title };
      await tx.insert(postLikes).values({ postId, userId });
      await tx
        .update(posts)
        .set({ likeCount: sql`${posts.likeCount} + 1` })
        .where(eq(posts.id, postId));
      return { changed: true, likeCount: post.likeCount + 1, authorId: post.authorId, title: post.title };
    }

    if (!existing[0]) return { changed: false, likeCount: post.likeCount, authorId: post.authorId, title: post.title };
    await tx.delete(postLikes).where(and(eq(postLikes.postId, postId), eq(postLikes.userId, userId)));
    await tx
      .update(posts)
      .set({ likeCount: sql`greatest(${posts.likeCount} - 1, 0)` })
      .where(eq(posts.id, postId));
    return { changed: true, likeCount: Math.max(post.likeCount - 1, 0), authorId: post.authorId, title: post.title };
  });

  if (liked && outcome.changed && outcome.authorId !== userId) {
    await notify({
      userId: outcome.authorId,
      type: "post_like",
      title: "有人赞了你的笔记",
      body: `你的笔记「${outcome.title}」收到了一个新的赞。`,
      link: `/community/${postId}`,
    }).catch(() => undefined);
  }
  return { liked, likeCount: outcome.likeCount };
}

export async function setPostFavorite(postId: string, userId: string, favorited: boolean) {
  const outcome = await getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ id: posts.id, favoriteCount: posts.favoriteCount })
      .from(posts)
      .where(and(eq(posts.id, postId), eq(posts.status, "published")))
      .limit(1)
      .for("update");
    const post = rows[0];
    if (!post) throw new AppError("笔记不存在或已隐藏", 404);

    const existing = await tx
      .select({ postId: postFavorites.postId })
      .from(postFavorites)
      .where(and(eq(postFavorites.postId, postId), eq(postFavorites.userId, userId)))
      .limit(1);

    if (favorited) {
      if (existing[0]) return { favoriteCount: post.favoriteCount };
      await tx.insert(postFavorites).values({ postId, userId });
      await tx
        .update(posts)
        .set({ favoriteCount: sql`${posts.favoriteCount} + 1` })
        .where(eq(posts.id, postId));
      return { favoriteCount: post.favoriteCount + 1 };
    }

    if (!existing[0]) return { favoriteCount: post.favoriteCount };
    await tx.delete(postFavorites).where(and(eq(postFavorites.postId, postId), eq(postFavorites.userId, userId)));
    await tx
      .update(posts)
      .set({ favoriteCount: sql`greatest(${posts.favoriteCount} - 1, 0)` })
      .where(eq(posts.id, postId));
    return { favoriteCount: Math.max(post.favoriteCount - 1, 0) };
  });

  return { favorited, favoriteCount: outcome.favoriteCount };
}

export async function addPostComment(
  postId: string,
  user: Pick<SessionUser, "id" | "name" | "avatarUrl" | "verificationStatus" | "campusArea" | "status">,
  content: string,
): Promise<CommunityComment> {
  if (user.status === "banned") throw new AppError("账号已被限制，无法评论", 403);
  await assertSensitiveText(content);
  const commentId = randomUUID();
  const postTitle = await getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ id: posts.id, authorId: posts.authorId, title: posts.title })
      .from(posts)
      .where(and(eq(posts.id, postId), eq(posts.status, "published")))
      .limit(1)
      .for("update");
    const post = rows[0];
    if (!post) throw new AppError("笔记不存在或已隐藏", 404);
    await tx.insert(postComments).values({
      id: commentId,
      postId,
      authorId: user.id,
      content,
    });
    await tx
      .update(posts)
      .set({ commentCount: sql`${posts.commentCount} + 1` })
      .where(eq(posts.id, postId));
    return post;
  });

  if (postTitle.authorId !== user.id) {
    await notify({
      userId: postTitle.authorId,
      type: "post_comment",
      title: "有人评论了你的笔记",
      body: `${user.name}：${content.slice(0, 80)}`,
      link: `/community/${postId}`,
    }).catch(() => undefined);
  }

  return {
    id: commentId,
    content,
    createdAt: new Date(),
    author: {
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      verificationStatus: user.verificationStatus,
      campusArea: user.campusArea,
    },
    canDelete: true,
  };
}

export async function deletePostComment(
  commentId: string,
  actor: { id: string; role: "student" | "admin" },
) {
  const db = getDb();
  const rows = await db
    .select({
      id: postComments.id,
      postId: postComments.postId,
      authorId: postComments.authorId,
      status: postComments.status,
      postAuthorId: posts.authorId,
    })
    .from(postComments)
    .innerJoin(posts, eq(postComments.postId, posts.id))
    .where(eq(postComments.id, commentId))
    .limit(1);
  const comment = rows[0];
  if (!comment) throw new AppError("评论不存在", 404);
  if (comment.authorId !== actor.id && comment.postAuthorId !== actor.id && actor.role !== "admin") {
    throw new AppError("无权删除这条评论", 403);
  }
  if (comment.status === "hidden") return { id: commentId, postId: comment.postId, authorId: comment.authorId };

  await db.transaction(async (tx) => {
    await tx.update(postComments).set({ status: "hidden" }).where(eq(postComments.id, commentId));
    await tx
      .update(posts)
      .set({ commentCount: sql`greatest(${posts.commentCount} - 1, 0)` })
      .where(eq(posts.id, comment.postId));
  });
  return { id: commentId, postId: comment.postId, authorId: comment.authorId };
}

export async function setUserFollow(followerId: string, followingId: string, following: boolean) {
  if (followerId === followingId) throw new AppError("不能关注自己", 400);
  const db = getDb();
  const targetRows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.id, followingId), eq(users.status, "active")))
    .limit(1);
  const target = targetRows[0];
  if (!target) throw new AppError("用户不存在", 404);

  let changed = false;
  const existing = await db
    .select({ followerId: userFollows.followerId })
    .from(userFollows)
    .where(and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId)))
    .limit(1);
  if (following) {
    if (!existing[0]) {
      await db
        .insert(userFollows)
        .values({ followerId, followingId })
        .onDuplicateKeyUpdate({ set: { followerId } });
      changed = true;
    }
  } else if (existing[0]) {
    await db
      .delete(userFollows)
      .where(and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId)));
    changed = true;
  }

  if (following && changed) {
    await notify({
      userId: followingId,
      type: "follow",
      title: "你有了一位新关注者",
      body: "有同学关注了你，去主页看看 TA 的笔记吧。",
      link: `/community/user/${followerId}`,
    }).catch(() => undefined);
  }

  const countRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(userFollows)
    .where(eq(userFollows.followingId, followingId));
  return { following, followerCount: Number(countRows[0]?.count ?? 0) };
}

export async function setCommunityPostVisibility(
  postId: string,
  action: "hide" | "restore",
  note?: string,
) {
  const db = getDb();
  const rows = await db
    .select({ id: posts.id, authorId: posts.authorId, title: posts.title, status: posts.status })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);
  const post = rows[0];
  if (!post) throw new AppError("笔记不存在", 404);
  const status = action === "hide" ? "hidden" : "published";
  await db.update(posts).set({ status }).where(eq(posts.id, postId));
  if (action === "hide" && post.status !== "hidden") {
    await notify({
      userId: post.authorId,
      type: "system",
      title: "你的笔记已被隐藏",
      body: `「${post.title}」因违反社区规范已被隐藏${note ? `：${note}` : "。"}`,
      link: `/community/user/${post.authorId}`,
    }).catch(() => undefined);
  }
  return { id: postId, status, authorId: post.authorId, title: post.title };
}