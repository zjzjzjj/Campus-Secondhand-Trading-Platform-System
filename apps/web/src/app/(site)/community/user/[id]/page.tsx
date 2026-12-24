import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { BookOpen, Heart, MapPin, PenLine, UsersRound } from "lucide-react";
import { getDb, users as usersTable } from "@campus/db";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityUserProfile } from "@/lib/community";
import { getUserActiveListingCards, type ListingCardData } from "@/lib/listings";
import { getReviewsForUser, getUserReputation } from "@/lib/reputation";
import { Avatar, Stars } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { FollowButton } from "@/components/community/follow-button";
import { PostMasonry } from "@/components/community/post-card";
import { ListingGrid } from "@/components/site/listing-card";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const rows = await getDb().select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, id)).limit(1);
  return { title: rows[0] ? `${rows[0].name} 的校园圈主页` : "校园圈主页" };
}

export const dynamic = "force-dynamic";

export default async function CommunityUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const tab = tabParam === "listings" ? "listings" : "posts";
  const viewer = await getCurrentUser();
  const profile = await getCommunityUserProfile(id, viewer?.id);
  if (!profile) notFound();
  const [activeListings, reputation, reviewList] = await Promise.all([
    getUserActiveListingCards(id, viewer?.id),
    getUserReputation(id),
    getReviewsForUser(id, 12),
  ]);

  const { user } = profile;
  const reputationCards = [
    { key: "seller", label: "卖家信誉", hint: "作为卖家收到的交易评价", data: reputation.seller },
    { key: "buyer", label: "买家信誉", hint: "作为买家收到的交易评价", data: reputation.buyer },
  ] as const;

  return (
    <div className="container-page pt-5 sm:pt-8">
      <section className="surface overflow-hidden">
        <div className="relative h-28 bg-forest-900 sm:h-36">
          <div className="paper-grid absolute inset-0 opacity-20" />
          <div className="absolute -right-8 -top-12 h-44 w-44 rounded-full bg-lime/25 blur-3xl" />
          <div className="absolute bottom-0 left-1/4 h-24 w-24 rounded-full bg-[#7ab8a0]/25 blur-2xl" />
          <span className="absolute right-4 top-4 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-[10px] font-medium tracking-wide text-lime backdrop-blur">
            青禾校园圈 · 同学主页
          </span>
        </div>

        <div className="relative px-5 pb-5 sm:px-7 sm:pb-6">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-3.5">
              <Avatar
                name={user.name}
                src={user.avatarUrl}
                size="xl"
                className="h-20 w-20 rounded-3xl text-2xl ring-4 ring-paper sm:h-24 sm:w-24"
              />
              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.7rem]">
                    {user.name}
                  </h1>
                  {user.verificationStatus === "verified" ? (
                    <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-medium text-forest-700">已校园认证</span>
                  ) : null}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-muted">
                  {user.school ? <span>{user.school}</span> : null}
                  {user.campusArea ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {user.campusArea}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {profile.isSelf ? (
                <>
                  <ButtonLink href="/community/new" variant="primary" size="md" className="rounded-full">
                    <PenLine className="h-4 w-4" /> 发笔记
                  </ButtonLink>
                  <ButtonLink href="/me" variant="outline" size="md" className="rounded-full">
                    个人中心
                  </ButtonLink>
                </>
              ) : (
                <FollowButton userId={user.id} initialFollowing={profile.isFollowing} size="md" />
              )}
            </div>
          </div>

          <div className="mt-4 max-w-2xl">
            <p className="text-sm leading-6 text-ink-soft">{user.bio || "这位同学还没有写简介，去看看 TA 的笔记吧。"}</p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-forest-900/10 pt-4">
            <div className="flex items-center gap-1.5 rounded-full bg-cream/70 px-3.5 py-1.5 text-xs text-ink-soft">
              <BookOpen className="h-3.5 w-3.5 text-forest-600" />
              <span className="font-bold text-ink">{profile.postCount}</span> 笔记
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-cream/70 px-3.5 py-1.5 text-xs text-ink-soft">
              <UsersRound className="h-3.5 w-3.5 text-forest-600" />
              <span className="font-bold text-ink">{profile.followingCount}</span> 关注
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-cream/70 px-3.5 py-1.5 text-xs text-ink-soft">
              <Heart className="h-3.5 w-3.5 text-coral" />
              <span className="font-bold text-ink">{profile.followerCount}</span> 粉丝
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {reputationCards.map((card) => (
              <div
                key={card.key}
                className="relative overflow-hidden rounded-2xl border border-forest-900/8 bg-[linear-gradient(135deg,rgba(247,244,235,0.9),rgba(255,255,255,0.75))] px-4 py-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-ink">{card.label}</p>
                    <p className="mt-0.5 text-[10px] text-ink-muted">{card.hint}</p>
                  </div>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-forest-700 ring-1 ring-forest-900/8">
                    5 分制
                  </span>
                </div>
                {card.data.count > 0 ? (
                  <div className="mt-2.5 flex items-end justify-between gap-3">
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-2xl font-extrabold text-forest-900">{card.data.rating.toFixed(1)}</span>
                      <span className="text-[11px] text-ink-muted">/ 5.0</span>
                    </div>
                    <div className="text-right">
                      <Stars value={card.data.rating} />
                      <p className="mt-1 text-[10px] text-ink-muted">{card.data.count} 条评价</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-ink-muted">还没有收到{card.key === "seller" ? "卖家" : "买家"}评价</p>
                )}
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-forest-900/8">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#1f5c42,#9fbf4a)] transition-[width] duration-700"
                    style={{ width: `${card.data.count > 0 ? Math.max(4, Math.min(100, (card.data.rating / 5) * 100)) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-5 flex items-center gap-2 border-b border-forest-900/10">
        <Link
          href={`/community/user/${user.id}`}
          className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition ${
            tab === "posts" ? "border-forest-800 text-forest-900" : "border-transparent text-ink-muted hover:text-forest-800"
          }`}
        >
          <BookOpen className="h-4 w-4" /> 笔记 <span className="text-xs text-ink-muted">{profile.postCount}</span>
        </Link>
        <Link
          href={`/community/user/${user.id}?tab=listings`}
          className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition ${
            tab === "listings" ? "border-forest-800 text-forest-900" : "border-transparent text-ink-muted hover:text-forest-800"
          }`}
        >
          <Heart className="h-4 w-4" /> 在售闲置 <span className="text-xs text-ink-muted">{activeListings.length}</span>
        </Link>
      </div>

      <div className="pt-4">
        {tab === "posts" ? (
          profile.posts.length > 0 ? (
            <PostMasonry posts={profile.posts} priorityCount={4} />
          ) : (
            <div className="surface px-6 py-14 text-center">
              <p className="font-display text-lg font-bold text-ink">还没有发布笔记</p>
              <p className="mt-1.5 text-sm text-ink-muted">
                {profile.isSelf ? "分享一段最近的校园生活，让大家认识你。" : "等 TA 分享第一篇笔记吧。"}
              </p>
              {profile.isSelf ? (
                <ButtonLink href="/community/new" variant="primary" size="md" className="mt-4">
                  发布第一篇笔记
                </ButtonLink>
              ) : null}
            </div>
          )
        ) : activeListings.length > 0 ? (
          <ListingGrid items={activeListings as ListingCardData[]} />
        ) : (
          <div className="surface px-6 py-14 text-center">
            <p className="font-display text-lg font-bold text-ink">暂时没有在售闲置</p>
            <p className="mt-1.5 text-sm text-ink-muted">
              {profile.isSelf ? "整理一下宿舍，把用不到的好物交给下一位同学。" : "过几天再来看看，也许会有新上架的好物。"}
            </p>
            {profile.isSelf ? (
              <ButtonLink href="/sell" variant="primary" size="md" className="mt-4">
                发布闲置
              </ButtonLink>
            ) : null}
          </div>
        )}
      </div>

      <section id="reviews" className="mt-9 scroll-mt-24">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">交易评价</h2>
            <p className="mt-1 text-xs text-ink-muted">来自真实交易订单的买卖双方互评，满分 5 分，评价不可修改。</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] text-ink-muted">
            <span className="rounded-full bg-cream/70 px-2.5 py-1">
              卖家信誉 {reputation.seller.count > 0 ? `${reputation.seller.rating.toFixed(1)}（${reputation.seller.count}）` : "暂无"}
            </span>
            <span className="rounded-full bg-cream/70 px-2.5 py-1">
              买家信誉 {reputation.buyer.count > 0 ? `${reputation.buyer.rating.toFixed(1)}（${reputation.buyer.count}）` : "暂无"}
            </span>
          </div>
        </div>

        {reviewList.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {reviewList.map((review) => (
              <article key={review.id} className="rounded-2xl border border-forest-900/10 bg-paper p-4 shadow-soft">
                <div className="flex items-center gap-2.5">
                  <Avatar name={review.reviewerName} src={review.reviewerAvatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-ink">{review.reviewerName}</span>
                      <span className="shrink-0 rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-medium text-forest-700">
                        {review.role === "seller" ? "评价卖家" : "评价买家"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-ink-muted">
                      {review.listingTitle} · {new Date(review.createdAt).toLocaleDateString("zh-CN")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="inline-flex items-center gap-1 text-xs font-bold text-[#b7790a]">
                      ★ {review.rating.toFixed(1)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-ink-muted">满分 5 分</p>
                  </div>
                </div>
                {review.content ? (
                  <p className="mt-3 text-sm leading-6 text-ink-soft">{review.content}</p>
                ) : (
                  <p className="mt-3 text-xs italic text-ink-muted">这位同学只打了分，没有留下文字评价。</p>
                )}
                <div className="mt-3 border-t border-forest-900/6 pt-2.5">
                  <Link
                    href={`/listings/${review.listingId}`}
                    className="text-[11px] font-medium text-forest-700 transition hover:text-forest-900"
                  >
                    查看对应闲置 →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="surface px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-ink">还没有交易评价</p>
            <p className="mt-1.5 text-xs text-ink-muted">完成一次面交后，买卖双方可以互相打 1–5 分并留下评价。</p>
          </div>
        )}
      </section>
    </div>
  );
}