import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { getUserActiveListingCards } from "@/lib/listings";
import { PostForm } from "@/components/community/post-form";

export const metadata: Metadata = { title: "发布笔记" };

export default async function NewCommunityPostPage({
  searchParams,
}: {
  searchParams: Promise<{ listingId?: string }>;
}) {
  await requireUser("/community/new");
  const user = (await getCurrentUser())!;
  const { listingId } = await searchParams;
  const activeListings = await getUserActiveListingCards(user.id, user.id);
  const listings = activeListings.map((item) => ({
    id: item.id,
    title: item.title,
    priceCents: item.priceCents,
    imageUrl: item.imageUrl,
  }));
  const linked = listingId ? listings.find((item) => item.id === listingId) : undefined;
  const prefill = linked
    ? {
        title: `出闲置｜${linked.title}`.slice(0, 30),
        listingId: linked.id,
        imageUrl: linked.imageUrl,
      }
    : undefined;

  return (
    <div className="container-page pt-5 pb-8 sm:pt-8">
      <Link href="/community" className="inline-flex items-center gap-1 text-xs text-ink-muted transition hover:text-forest-800">
        <ChevronLeft className="h-3.5 w-3.5" /> 返回校园圈
      </Link>
      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Share Something</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">发布笔记</h1>
        <p className="mt-2 text-sm text-ink-muted">
          分享一段真实经历，或者晒出你的闲置好物。内容发布后会出现在校园圈的发现流里。
        </p>
      </div>

      <div className="mt-6">
        <PostForm
          mode="create"
          listings={listings}
          prefill={prefill}
          author={{ name: user.name, avatarUrl: user.avatarUrl }}
        />
      </div>
    </div>
  );
}