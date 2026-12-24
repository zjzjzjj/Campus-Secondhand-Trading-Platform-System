import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { BookOpen, Heart, MapPin, PenLine, UsersRound } from "lucide-react";
import { getDb, users as usersTable } from "@campus/db";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityUserProfile } from "@/lib/community";
import { getUserActiveListingCards, type ListingCardData } from "@/lib/listings";
import { Avatar } from "@/components/ui/avatar";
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
  const activeListings = await getUserActiveListingCards(id, viewer?.id);

  const { user } = profile;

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
    </div>
  );
}