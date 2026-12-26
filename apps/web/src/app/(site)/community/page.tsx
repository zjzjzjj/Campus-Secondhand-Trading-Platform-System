import type { Metadata } from "next";
import { Sparkles, PenLine } from "lucide-react";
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
      <section className="container-page flex flex-wrap items-center justify-between gap-3 pt-5 sm:pt-7">
        <h1 className="text-2xl font-bold tracking-tight text-forest-900 sm:text-3xl">校园圈</h1>
        <div className="flex items-center gap-2">
          <ButtonLink href="/listings" variant="outline" size="sm">逛闲置</ButtonLink>
          <ButtonLink href="/community/new" size="sm"><PenLine size={16}/>发笔记</ButtonLink>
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