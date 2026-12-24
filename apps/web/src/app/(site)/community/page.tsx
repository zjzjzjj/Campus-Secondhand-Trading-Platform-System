import type { Metadata } from "next";
import { Compass, PenLine, Sparkles } from "lucide-react";
import { POST_CATEGORY_LABEL } from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityPosts } from "@/lib/community";
import { ButtonLink } from "@/components/ui/button";
import { CommunityFeed } from "@/components/community/community-feed";
import { CommunityToolbar } from "@/components/community/community-toolbar";

export const metadata: Metadata = {
  title: "校园圈",
  description: "分享校园学习、工作、日常与交友内容，也在这里发现同学的在售闲置。",
};

export const dynamic = "force-dynamic";

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; category?: string; q?: string }>;
}) {
  const params = await searchParams;
  const tab = params.tab === "following" ? "following" : "discover";
  const rawCategory = params.category ?? "";
  const category = POST_CATEGORY_LABEL[rawCategory] ? rawCategory : "";
  const q = (params.q ?? "").trim().slice(0, 60);
  const user = await getCurrentUser();
  const feed = await getCommunityPosts({ tab, category, q }, user?.id);

  return (
    <div className="pb-4">
      <section className="container-page pt-5 sm:pt-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 px-5 py-6 text-paper shadow-lift sm:px-9 sm:py-9">
          <div className="paper-grid absolute inset-0 opacity-[0.14]" />
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-lime/20 blur-3xl" />
          <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#7ab8a0]/20 blur-3xl" />

          <div className="relative flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-medium tracking-wide text-lime backdrop-blur">
                <Compass className="h-3.5 w-3.5" />
                青禾集市 · 校园圈
              </div>
              <h1 className="mt-3 font-display text-[1.7rem] font-extrabold leading-[1.2] tracking-tight sm:mt-4 sm:text-[2.35rem] lg:text-[2.5rem]">
                刷到同学的日常，<span className="text-lime">也遇见喜欢的闲置。</span>
              </h1>
              <p className="mt-2.5 max-w-xl text-[13px] leading-6 text-forest-50/75 sm:mt-3 sm:text-[15px]">
                学习经验、实习日常、食堂探店、找搭子，还有正在出清的好物。分享一点真实校园生活，让内容和好物都被看见。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <ButtonLink
                href="/community/new"
                variant="lime"
                size="lg"
                className="h-10 rounded-full px-4 text-xs sm:h-12 sm:px-5 sm:text-sm"
              >
                <PenLine className="h-4 w-4" />
                发笔记
              </ButtonLink>
              <ButtonLink
                href="/listings"
                variant="outline"
                size="lg"
                className="h-10 rounded-full border-white/20 bg-white/[0.06] px-4 text-xs text-paper hover:border-white/40 hover:bg-white/10 hover:text-white sm:h-12 sm:px-5 sm:text-sm"
              >
                <Sparkles className="h-4 w-4 text-lime" />
                逛闲置
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-5">
        <CommunityToolbar tab={tab} category={category} q={q} isLoggedIn={Boolean(user)} />
        <section className="container-page">
          {tab === "following" && !user ? (
            <div className="surface mx-auto mt-6 flex max-w-xl flex-col items-center px-6 py-14 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-700">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-ink">登录后查看关注流</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
                关注喜欢的同学，他们新发布的笔记会第一时间出现在这里。
              </p>
              <ButtonLink href="/login?next=/community?tab=following" variant="primary" size="md" className="mt-5">
                登录查看
              </ButtonLink>
            </div>
          ) : (
            <CommunityFeed
              key={`${tab}|${category}|${q}`}
              initialItems={feed.items}
              initialCursor={feed.nextCursor}
              initialHasMore={feed.hasMore}
              tab={tab}
              category={category}
              q={q}
              isLoggedIn={Boolean(user)}
            />
          )}
        </section>
      </div>
    </div>
  );
}