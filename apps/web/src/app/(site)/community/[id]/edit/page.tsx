import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { getCommunityPostDetail } from "@/lib/community";
import { getUserActiveListingCards } from "@/lib/listings";
import { PostForm } from "@/components/community/post-form";

export const metadata: Metadata = { title: "编辑笔记" };

export default async function EditCommunityPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/community/${id}/edit`);
  const user = (await getCurrentUser())!;
  const post = await getCommunityPostDetail(id, user.id);
  if (!post || post.author.id !== user.id) notFound();

  const activeListings = await getUserActiveListingCards(user.id, user.id);
  const listings = activeListings.map((item) => ({
    id: item.id,
    title: item.title,
    priceCents: item.priceCents,
    imageUrl: item.imageUrl,
  }));
  const activeIds = new Set(listings.map((item) => item.id));

  return (
    <div className="container-page pt-5 pb-8 sm:pt-8">
      <Link href={`/community/${post.id}`} className="inline-flex items-center gap-1 text-xs text-ink-muted transition hover:text-forest-800">
        <ChevronLeft className="h-3.5 w-3.5" /> 返回笔记
      </Link>
      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Edit Note</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">编辑笔记</h1>
        <p className="mt-2 text-sm text-ink-muted">修改标题、图片和正文，保存后立即生效。</p>
      </div>

      <div className="mt-6">
        <PostForm
          mode="edit"
          listings={listings}
          author={{ name: user.name, avatarUrl: user.avatarUrl }}
          initial={{
            id: post.id,
            title: post.title,
            content: post.content,
            category: post.category,
            campusArea: post.campusArea,
            listingId: post.listing && activeIds.has(post.listing.id) ? post.listing.id : null,
            images: post.images.map((image) => ({ url: image.url, width: image.width, height: image.height })),
          }}
        />
      </div>
    </div>
  );
}