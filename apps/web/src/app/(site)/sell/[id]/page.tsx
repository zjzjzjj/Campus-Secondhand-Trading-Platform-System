import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCategories, getListingDetail } from "@/lib/listings";
import { ListingForm } from "@/components/sell/listing-form";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "编辑闲置" };

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/sell/${id}`)}`);
  if (user.verificationStatus !== "verified" && user.role !== "admin") redirect("/me/verify");

  const listing = await getListingDetail(id);
  if (!listing) notFound();
  if (listing.sellerId !== user.id && user.role !== "admin") notFound();

  if (listing.status === "reserved" || listing.status === "sold") {
    return (
      <div className="container-page py-14">
        <div className="surface mx-auto max-w-xl p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff2d8] text-[#9b6a17]">
            <AlertCircle className="h-7 w-7" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">
            {listing.status === "reserved" ? "这件闲置正在面交流程中" : "已售出的闲置不能编辑"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            {listing.status === "reserved"
              ? "为避免影响已经提交的面交申请，预约期间暂时不能修改商品。订单取消或超时后会恢复可编辑。"
              : "这笔交易已经完成，商品会保留在成交记录中。你仍然可以发布新的闲置。"}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <ButtonLink href="/orders" variant="primary">查看交易订单</ButtonLink>
            <ButtonLink href={`/listings/${listing.id}`} variant="outline">查看商品页</ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  const categories = await getCategories(true);
  return (
    <div className="container-page pt-6 sm:pt-8">
      <div className="mb-6">
        <Link href="/me/listings" className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-forest-800">
          <ArrowLeft className="h-3.5 w-3.5" /> 返回我的闲置
        </Link>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Edit listing</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">编辑闲置</h1>
        <p className="mt-2 text-sm text-ink-muted">修改后保存即可生效，历史浏览和收藏会保留。</p>
      </div>
      <ListingForm
        categories={categories}
        initial={{
          id: listing.id,
          title: listing.title,
          description: listing.description,
          categoryId: listing.categoryId,
          priceCents: listing.priceCents,
          originalPriceCents: listing.originalPriceCents,
          condition: listing.condition,
          campusArea: listing.campusArea,
          meetupSpot: listing.meetupSpot,
          isNegotiable: listing.isNegotiable,
          status: listing.status,
          images: listing.images.map((image) => image.url),
        }}
      />
    </div>
  );
}