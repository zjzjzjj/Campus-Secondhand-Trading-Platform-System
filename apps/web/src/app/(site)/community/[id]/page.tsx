import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowUpRight, ChevronRight, Clock3, Eye, MapPin } from "lucide-react";
import { getDb, posts as postsTable } from "@campus/db";
import { POST_CATEGORY_LABEL, formatPrice, relativeTime } from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityComments, getCommunityPostDetail } from "@/lib/community";
import { Avatar } from "@/components/ui/avatar";
import { FollowButton } from "@/components/community/follow-button";
import { PostComments } from "@/components/community/post-comments";
import { PostDetailActions } from "@/components/community/post-detail-actions";
import { PostGallery } from "@/components/community/post-gallery";
import { PostOwnerActions } from "@/components/community/post-owner-actions";
import { CommunityCategoryIcon, categoryToneClass } from "@/components/community/category-icon";
import { ReportDialog } from "@/components/site/report-dialog";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const rows = await getDb()
    .select({ title: postsTable.title })
    .from(postsTable)
    .where(eq(postsTable.id, id))
    .limit(1);
  return { title: rows[0]?.title ?? "校园圈笔记" };
}

export const dynamic = "force-dynamic";

export default async function CommunityPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const post = await getCommunityPostDetail(id, user?.id);
  if (!post) notFound();

  const comments = await getCommunityComments(id, {
    viewer: user ? { id: user.id, role: user.role } : null,
    postAuthorId: post.author.id,
  });
  const isOwner = user?.id === post.author.id;
  const listing = post.listing;
  const listingStatusLabel =
    listing?.status === "active" ? "在售" : listing?.status === "reserved" ? "已预约" : listing?.status === "sold" ? "已售出" : "";

  return (
    <div className="container-page pt-5 sm:pt-7">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted" aria-label="面包屑">
        <Link href="/community" className="hover:text-forest-800">校园圈</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/community?category=${post.category}`} className="hover:text-forest-800">
          {POST_CATEGORY_LABEL[post.category]}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="line-clamp-1 max-w-[200px] text-ink-soft sm:max-w-[320px]">{post.title}</span>
      </nav>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-start lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-24">
          <PostGallery images={post.images} title={post.title} />
        </div>

        <article className="surface min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <Link href={`/community/user/${post.author.id}`} className="flex min-w-0 items-center gap-2.5">
              <Avatar name={post.author.name} src={post.author.avatarUrl} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-bold text-ink">{post.author.name}</span>
                  {post.author.verificationStatus === "verified" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-medium text-forest-700">
                      已校园认证
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-muted">
                  <span>{post.author.campusArea ?? post.campusArea}</span>
                  {post.authorBio ? <span className="line-clamp-1 max-w-[210px]">{post.authorBio}</span> : null}
                </p>
              </div>
            </Link>

            {isOwner ? (
              <PostOwnerActions postId={post.id} />
            ) : (
              <FollowButton userId={post.author.id} initialFollowing={post.isFollowingAuthor} />
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-ink-muted">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${categoryToneClass(post.category)}`}>
              <CommunityCategoryIcon category={post.category} className="h-3 w-3" />
              {POST_CATEGORY_LABEL[post.category]}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {post.campusArea}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3 w-3" />
              {relativeTime(post.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {post.viewCount} 次浏览
            </span>
          </div>

          <h1 className="mt-3 font-display text-[1.55rem] font-extrabold leading-snug tracking-tight text-ink sm:text-[1.75rem]">
            {post.title}
          </h1>
          <p className="mt-3.5 whitespace-pre-line text-[15px] leading-8 text-ink-soft">{post.content}</p>

          {listing ? (
            <Link
              href={`/listings/${listing.id}`}
              className="group mt-5 flex items-center gap-3 rounded-2xl border border-forest-900/10 bg-cream/65 p-3 transition hover:border-forest-600/35 hover:bg-cream"
            >
              {post.coverUrl ? (
                <img
                  src={post.coverUrl}
                  alt={listing.title}
                  className="h-16 w-16 shrink-0 rounded-xl border border-forest-900/10 object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-forest-600">
                  笔记同款闲置 · {listingStatusLabel || "闲置"}
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-ink group-hover:text-forest-800">{listing.title}</p>
                <p className="mt-0.5 font-display text-lg font-extrabold leading-none text-forest-900">
                  {formatPrice(listing.priceCents)}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-forest-800 px-3 py-1.5 text-[11px] font-medium text-paper transition group-hover:bg-forest-700">
                去看看 <ArrowUpRight className="h-3 w-3" />
              </span>
            </Link>
          ) : null}

          <div className="mt-4">
            <PostDetailActions
              postId={post.id}
              initialLiked={post.isLiked}
              initialLikeCount={post.likeCount}
              initialFavorited={post.isFavorited}
              initialFavoriteCount={post.favoriteCount}
              commentCount={post.commentCount}
            />
          </div>

          <PostComments
            postId={post.id}
            isLoggedIn={Boolean(user)}
            initialComments={comments.map((comment) => ({
              ...comment,
              createdAt: comment.createdAt.toISOString(),
            }))}
          />

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-forest-900/10 pt-4 text-[11px] text-ink-muted">
            <span>发布于 {relativeTime(post.createdAt)} · 内容仅代表作者个人分享</span>
            {!isOwner && user ? <ReportDialog targetType="post" targetId={post.id} label="举报这篇笔记" /> : null}
          </div>
        </article>
      </div>
    </div>
  );
}