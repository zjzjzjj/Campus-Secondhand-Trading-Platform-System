import Link from "next/link";
import { formatPrice, CONDITION_LABEL } from "@campus/shared";
import type { ListingCardData } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { FavoriteButton } from "./favorite-button";

export function ListingCard({ listing, className, priority }: {
  listing: ListingCardData;
  className?: string;
  priority?: boolean;
}) {
  const unavailable = listing.status !== "active";
  return (
    <article className={cn("relative min-w-0", className)}>
      <Link href={`/listings/${listing.id}`} className="group block rounded-[14px]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-forest-50">
          {listing.imageUrl ? (
            <img src={listing.imageUrl} alt={listing.title} loading={priority ? "eager" : "lazy"}
              className={cn("size-full object-cover transition-transform duration-200 group-hover:scale-[1.025]", unavailable && "opacity-65 saturate-50")} />
          ) : <div className="grid h-full place-items-center text-sm text-ink-muted">暂无图片</div>}
          {unavailable && <span className="absolute left-2 top-2 rounded-full bg-ink/85 px-3 py-1 text-xs text-white">
            {listing.status === "sold" ? "已卖出" : listing.status === "reserved" ? "已被预约" : "已下架"}
          </span>}
        </div>
        <h3 className="mt-2.5 line-clamp-2 min-h-10 break-words text-sm font-semibold leading-5 group-hover:text-forest-700 md:text-[15px] lg:line-clamp-1 lg:min-h-6 lg:leading-6" title={listing.title}>{listing.title}</h3>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
          <span className="text-xl font-bold tabular-nums tracking-tight text-forest-800">{formatPrice(listing.priceCents)}</span>
          <span className="text-xs text-ink-muted">{listing.campusArea}</span>
        </div>
        <p className="mt-1 truncate text-xs text-ink-muted">
          {CONDITION_LABEL[listing.condition]} · {listing.sellerReviewCount ? `卖家评分 ${listing.sellerRating.toFixed(1)}` : listing.sellerVerification === "verified" ? "校园认证" : listing.categoryName}
        </p>
      </Link>
      <FavoriteButton listingId={listing.id} initialFavorited={listing.isFavorited} className="absolute right-2 top-2 after:absolute after:-inset-1" />
    </article>
  );
}

export function ListingGrid({ items, className }: { items: ListingCardData[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-5", className)}>
      {items.map((item, index) => <ListingCard key={item.id} listing={item} priority={index < 4} />)}
    </div>
  );
}
