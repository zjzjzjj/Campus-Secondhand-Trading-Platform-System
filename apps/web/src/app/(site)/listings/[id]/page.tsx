import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronRight,
  Clock3,
  Eye,
  Heart,
  MapPin,
  Pencil,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
} from "lucide-react";
import {
  CAMPUS_NAME,
  CONDITION_LABEL,
  LISTING_STATUS_LABEL,
  canViewListing,
  formatPrice,
  relativeTime,
} from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getListingDetail, getSimilarListings, isFavorited, recordListingView } from "@/lib/listings";
import { getReviewsForUser } from "@/lib/reputation";
import { expireStaleOrders } from "@/lib/orders";
import { getBalanceCents } from "@/lib/wallet";
import { Avatar, Stars } from "@/components/ui/avatar";
import { Badge, ConditionBadge, VerificationBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { FavoriteButton } from "@/components/site/favorite-button";
import { ImageGallery } from "@/components/site/image-gallery";
import { ContactSellerButton, ReserveButton } from "@/components/site/listing-actions";
import { BalancePurchaseButton } from "@/components/site/balance-purchase-button";
import { ListingGrid } from "@/components/site/listing-card";
import { ReportDialog } from "@/components/site/report-dialog";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingDetail(id).catch(() => null);
  return { title: listing?.title ?? "闲置详情" };
}

export default async function ListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await expireStaleOrders();
  const listing = await getListingDetail(id);
  if (!listing) notFound();

  const user = await getCurrentUser();
  const isOwner = user?.id === listing.sellerId;
  const isAdmin = user?.role === "admin";
  if (!canViewListing(listing.status, { isOwner: Boolean(isOwner), isAdmin: Boolean(isAdmin) })) {
    notFound();
  }

  if (!isOwner) {
    await recordListingView(id, user?.id);
  }

  const [similar, favorited, sellerReviews, walletBalanceCents] = await Promise.all([
    getSimilarListings(listing, 4),
    user ? isFavorited(user.id, id) : Promise.resolve(false),
    getReviewsForUser(listing.sellerId, 3),
    user ? getBalanceCents(user.id).catch(() => 0) : Promise.resolve(0),
  ]);

  const statusTone =
    listing.status === "active"
      ? "green"
      : listing.status === "reserved"
        ? "amber"
        : listing.status === "sold"
          ? "neutral"
          : "red";

  return (
    <div className="container-page pt-6 sm:pt-8">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-forest-800">首页</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/listings" className="hover:text-forest-800">逛闲置</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/listings?category=${listing.categorySlug}`} className="hover:text-forest-800">
          {listing.categoryName}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="line-clamp-1 max-w-[220px] text-ink-soft">{listing.title}</span>
      </nav>

      <div className="mt-5 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-x-9 lg:gap-y-0">
        <div className="contents">
          <div className="order-1 min-w-0 lg:col-start-1 lg:row-start-1">
            <ImageGallery
              images={listing.images.map((image) => ({ id: image.id, url: image.url }))}
              title={listing.title}
            />
          </div>

          <section className="order-3 rounded-3xl border border-forest-900/10 bg-paper p-5 shadow-card sm:p-7 lg:col-start-1 lg:row-start-2 lg:mt-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-ink">物品描述</h2>
              <span className="text-xs text-ink-muted">发布于 {relativeTime(listing.publishedAt ?? listing.createdAt)}</span>
            </div>
            <p className="mt-4 whitespace-pre-line text-[15px] leading-8 text-ink-soft">{listing.description}</p>

            <div className="mt-6 grid gap-3 border-t border-forest-900/10 pt-6 sm:grid-cols-3">
              <DetailFact icon={<Tag className="h-4 w-4" />} label="成色" value={CONDITION_LABEL[listing.condition] ?? listing.condition} />
              <DetailFact icon={<MapPin className="h-4 w-4" />} label="所在区域" value={listing.campusArea} />
              <DetailFact icon={<Sparkles className="h-4 w-4" />} label="交易方式" value="余额直购 / 线下当面" />
            </div>
          </section>

          <section className="order-4 rounded-3xl border border-[#e8c98a]/60 bg-[#fff9ed] p-5 sm:p-6 lg:col-start-1 lg:row-start-3 lg:mt-5">
            <div className="flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-[#9b6a17] shadow-sm">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-ink">交易与交付小提醒</h3>
                <p className="mt-1.5 text-sm leading-6 text-ink-soft/85">
                  可以选择「余额购买」直接支付，支付成功后商品立即下架，请通过站内消息和卖家协商线下交付，收到物品确认无误后到订单页点击「确认收货」；也可以沿用面交预约，见面验货后再完成交易。不要脱离平台向陌生账号转账或点击陌生链接。
                </p>
                <Link href="/safety" className="mt-2 inline-flex text-xs font-semibold text-[#8b5e12] underline underline-offset-4">
                  阅读完整安全指南
                </Link>
              </div>
            </div>
          </section>

          {similar.length > 0 ? (
            <section className="order-6 lg:col-start-1 lg:row-start-4 lg:mt-10">
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest-600">You may also like</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-ink">同类闲置</h2>
                </div>
                <Link href={`/listings?category=${listing.categorySlug}`} className="text-xs font-medium text-forest-700 hover:text-forest-900">
                  查看更多 →
                </Link>
              </div>
              <ListingGrid items={similar} className="lg:grid-cols-4" />
            </section>
          ) : null}
        </div>

        <aside className="contents lg:sticky lg:top-24 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:flex lg:h-fit lg:flex-col lg:gap-4">
          <div className="order-2 rounded-3xl border border-forest-900/10 bg-paper p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone as "green" | "amber" | "neutral" | "red"}>
                {LISTING_STATUS_LABEL[listing.status] ?? listing.status}
              </Badge>
              <ConditionBadge condition={listing.condition} />
              <Link
                href={`/listings?category=${listing.categorySlug}`}
                className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-medium leading-5 text-forest-700 transition hover:bg-forest-100"
              >
                {listing.categoryName}
              </Link>
            </div>

            <h1 className="mt-3 font-display text-[22px] font-extrabold leading-snug tracking-tight text-ink sm:text-2xl">
              {listing.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-end gap-x-3 gap-y-1">
              <span className="font-display text-4xl font-extrabold tracking-tight text-forest-900">
                {formatPrice(listing.priceCents)}
              </span>
              {listing.originalPriceCents && listing.originalPriceCents > listing.priceCents ? (
                <span className="pb-1 text-sm text-ink-muted line-through">
                  原价 {formatPrice(listing.originalPriceCents)}
                </span>
              ) : null}
              {listing.isNegotiable ? (
                <span className="mb-1 rounded-full bg-lime-soft px-2 py-0.5 text-[10px] font-medium text-forest-800">
                  可小刀
                </span>
              ) : null}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl bg-forest-50/70 px-3.5 py-3">
                <span className="flex items-center gap-1.5 text-ink-muted">
                  <MapPin className="h-3.5 w-3.5" /> 面交地点
                </span>
                <p className="mt-1.5 font-semibold text-ink">{listing.meetupSpot}</p>
                <p className="mt-0.5 text-ink-muted">{listing.campusArea}</p>
              </div>
              <div className="rounded-2xl bg-forest-50/70 px-3.5 py-3">
                <span className="flex items-center gap-1.5 text-ink-muted">
                  <Clock3 className="h-3.5 w-3.5" /> 活跃情况
                </span>
                <p className="mt-1.5 font-semibold text-ink">{listing.viewCount} 次浏览</p>
                <p className="mt-0.5 text-ink-muted">{listing.favoriteCount} 人收藏</p>
              </div>
            </div>

            {listing.status === "reserved" ? (
              <div className="mt-4 rounded-2xl bg-[#fff6e3] px-4 py-3 text-xs leading-5 text-[#80540d]">
                当前已有同学发起面交申请。如果对方取消或超时，商品会自动重新上架。
              </div>
            ) : null}
            {listing.status === "sold" ? (
              <div className="mt-4 rounded-2xl bg-[#eeece4] px-4 py-3 text-xs leading-5 text-ink-soft">
                这件闲置已经找到新主人啦。可以看看同类闲置，或者自己发布一件。
              </div>
            ) : null}
            {listing.status === "removed" ? (
              <div className="mt-4 rounded-2xl bg-coral-soft px-4 py-3 text-xs leading-5 text-[#a13820]">
                这件闲置已下架，仅发布者和管理员可见。
              </div>
            ) : null}

            {isOwner ? (
              <div className="mt-5 space-y-2.5">
                {listing.status === "sold" ? (
                  <ButtonLink href="/orders" variant="outline" size="lg" className="w-full">
                    查看交易订单
                  </ButtonLink>
                ) : (
                  <ButtonLink href={`/sell/${listing.id}`} variant="primary" size="lg" className="w-full">
                    <Pencil className="h-4 w-4" /> 编辑这件闲置
                  </ButtonLink>
                )}
                {listing.status === "active" ? (
                  <ButtonLink href={`/community/new?listingId=${listing.id}`} variant="outline" size="lg" className="w-full">
                    <Share2 className="h-4 w-4" /> 分享到校园圈
                  </ButtonLink>
                ) : null}
                <ButtonLink href="/me/listings" variant="outline" size="lg" className="w-full">
                  <Store className="h-4 w-4" /> 管理我的闲置
                </ButtonLink>
                <p className="text-center text-[11px] text-ink-muted">这是你发布的闲置，其他同学无法申请面交。</p>
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-2.5">
                  <BalancePurchaseButton
                    listing={{
                      id: listing.id,
                      title: listing.title,
                      priceCents: listing.priceCents,
                      meetupSpot: listing.meetupSpot,
                      status: listing.status,
                      sellerId: listing.sellerId,
                    }}
                    viewer={
                      user
                        ? { id: user.id, verificationStatus: user.verificationStatus, status: user.status }
                        : null
                    }
                    walletBalanceCents={walletBalanceCents}
                  />
                  {listing.status === "active" ? (
                    <ReserveButton
                      listing={{
                        id: listing.id,
                        title: listing.title,
                        meetupSpot: listing.meetupSpot,
                        status: listing.status,
                        sellerId: listing.sellerId,
                      }}
                      viewer={
                        user
                          ? { id: user.id, verificationStatus: user.verificationStatus, status: user.status }
                          : null
                      }
                    />
                  ) : null}
                  <div className="grid grid-cols-[1fr_auto] gap-2.5">
                    <ContactSellerButton listingId={listing.id} />
                    <FavoriteButton
                      listingId={listing.id}
                      initialFavorited={favorited}
                      initialCount={listing.favoriteCount}
                      variant="button"
                      className="w-auto px-4"
                    />
                  </div>
                </div>
                <div className="mt-3 text-center">
                  <ReportDialog targetType="listing" targetId={listing.id} />
                </div>
              </>
            )}
          </div>

          <div className="order-5 rounded-3xl border border-forest-900/10 bg-paper p-5 shadow-card">
            <div className="flex items-start gap-3.5">
              <Avatar name={listing.sellerName} src={listing.sellerAvatar} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-base font-bold text-ink">
                    <Link href={`/community/user/${listing.sellerId}`} className="transition hover:text-forest-700">
                      {listing.sellerName}
                    </Link>
                  </h2>
                  <VerificationBadge status={listing.sellerVerification} compact />
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {listing.sellerCampusArea ? `${listing.sellerCampusArea} · ` : ""}
                  {listing.sellerCreatedAt ? `${new Date(listing.sellerCreatedAt).getFullYear()} 年加入` : CAMPUS_NAME}
                </p>
              </div>
            </div>

            {listing.sellerBio ? (
              <p className="mt-3 rounded-2xl bg-forest-50/60 px-3.5 py-2.5 text-xs leading-5 text-ink-soft">{listing.sellerBio}</p>
            ) : null}

            <div className="mt-4 grid grid-cols-3 divide-x divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white/60 py-3 text-center">
              <div>
                <p className="font-display text-lg font-extrabold text-forest-900">{listing.sellerCredit}</p>
                <p className="mt-0.5 text-[10px] text-ink-muted">信用分</p>
              </div>
              <div>
                <p className="flex items-center justify-center gap-1 font-display text-lg font-extrabold text-forest-900">
                  {listing.sellerReviewCount > 0 ? listing.sellerRating.toFixed(1) : "—"}
                </p>
                <p className="mt-0.5 text-[10px] text-ink-muted">{listing.sellerReviewCount} 条评价</p>
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-forest-900">{listing.sellerSoldCount}</p>
                <p className="mt-0.5 text-[10px] text-ink-muted">件已成交</p>
              </div>
            </div>

            {listing.sellerReviewCount > 0 ? (
              <div className="mt-3 flex items-center justify-center gap-2 text-xs text-ink-muted">
                <Stars value={listing.sellerRating} />
                <span>交易评价不错</span>
              </div>
            ) : (
              <p className="mt-3 text-center text-xs text-ink-muted">这位同学还没有收到交易评价</p>
            )}

            {sellerReviews.length > 0 ? (
              <div className="mt-4 border-t border-forest-900/8 pt-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-ink">卖家收到的评价</p>
                  <Link
                    href={`/community/user/${listing.sellerId}#reviews`}
                    className="text-[11px] font-medium text-forest-700 transition hover:text-forest-900"
                  >
                    查看全部
                  </Link>
                </div>
                <ul className="mt-2.5 space-y-2.5">
                  {sellerReviews.map((review) => (
                    <li key={review.id} className="rounded-2xl bg-white/70 px-3 py-2.5 ring-1 ring-forest-900/6">
                      <div className="flex items-center gap-2">
                        <Avatar name={review.reviewerName} src={review.reviewerAvatar} size="xs" />
                        <span className="truncate text-xs font-semibold text-ink">{review.reviewerName}</span>
                        <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#b7790a]">
                          ★ {review.rating.toFixed(1)}
                        </span>
                      </div>
                      {review.content ? (
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-5 text-ink-soft">{review.content}</p>
                      ) : null}
                      <p className="mt-1 truncate text-[10px] text-ink-muted">
                        {review.listingTitle} · {relativeTime(review.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-4 flex items-center gap-2 rounded-xl bg-forest-50/60 px-3.5 py-2.5 text-[11px] leading-5 text-ink-muted">
              <ShieldCheck className="h-4 w-4 shrink-0 text-forest-600" />
              建议所有沟通和约定都在站内完成，方便遇到问题时追溯。
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function DetailFact({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-forest-50/60 px-3.5 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-forest-700 shadow-sm">{icon}</span>
      <div>
        <p className="text-[10px] text-ink-muted">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}