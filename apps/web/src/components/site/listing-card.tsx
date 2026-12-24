import Link from "next/link";
import { Eye, MapPin, Star } from "lucide-react";
import { formatPrice } from "@campus/shared";
import type { ListingCardData } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { ConditionBadge } from "@/components/ui/badge";
import { FavoriteButton } from "./favorite-button";

export function ListingCard({
  listing,
  className,
  priority,
}: {
  listing: ListingCardData;
  className?: string;
  priority?: boolean;
}) {
  const unavailable = listing.status !== "active";
  return (
    <article className={cn("group relative flex flex-col", className)}>
      <Link
        href={`/listings/${listing.id}`}
        className="flex h-full flex-col overflow-hidden rounded-2xl border border-forest-900/10 bg-paper transition duration-300 hover:-translate-y-1 hover:border-forest-700/25 hover:shadow-lift hover:ring-1 hover:ring-forest-700/10"
      >
        <div className="media-shine relative aspect-[4/3] overflow-hidden bg-forest-50">
          {listing.imageUrl ? (
            <img
              src={listing.imageUrl}
              alt={listing.title}
              loading={priority ? "eager" : "lazy"}
              className={cn(
                "h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]",
                unavailable && "opacity-65 saturate-[0.7]",
              )}
            />
          ) : (
            <div className="paper-grid grid h-full w-full place-items-center text-sm text-ink-muted">
              暂无图片
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-forest-950/25 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" aria-hidden />
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            <ConditionBadge condition={listing.condition} />
            {listing.status === "reserved" ? (
              <span className="rounded-full bg-forest-950/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                已被预约
              </span>
            ) : null}
            {listing.status === "sold" ? (
              <span className="rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                已售出
              </span>
            ) : null}
          </div>
          <FavoriteButton
            listingId={listing.id}
            initialFavorited={listing.isFavorited}
            className="absolute right-3 top-3"
          />
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
            <span className="rounded-full bg-forest-50 px-2 py-0.5 font-medium text-forest-700">
              {listing.categoryName}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {listing.campusArea}
            </span>
          </div>

          <h3 className="mt-2.5 line-clamp-2 min-h-[2.75rem] text-[15px] font-semibold leading-[1.45] text-ink transition group-hover:text-forest-800">
            {listing.title}
          </h3>

          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="font-display text-xl font-extrabold tracking-tight text-forest-900 transition duration-300 group-hover:text-forest-700">
                {formatPrice(listing.priceCents)}
              </span>
              {listing.originalPriceCents && listing.originalPriceCents > listing.priceCents ? (
                <span className="text-[11px] text-ink-muted line-through">
                  {formatPrice(listing.originalPriceCents)}
                </span>
              ) : null}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-ink-muted">
              <Eye className="h-3 w-3" />
              {listing.viewCount}
            </span>
          </div>

          <div className="mt-3.5 flex items-center gap-2 border-t border-forest-900/[0.07] pt-3">
            <Avatar name={listing.sellerName} size="xs" />
            <span className="truncate text-xs text-ink-soft">{listing.sellerName}</span>
            <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-ink-soft">
              {listing.sellerReviewCount > 0 ? (
                <>
                  <Star className="h-3 w-3 fill-[#e6a817] text-[#e6a817]" />
                  {listing.sellerRating.toFixed(1)}
                  <span className="text-ink-muted">({listing.sellerReviewCount})</span>
                </>
              ) : (
                <span className="text-ink-muted">暂无评分</span>
              )}
              {listing.sellerVerification === "verified" ? (
                <span className="ml-1 h-1.5 w-1.5 rounded-full bg-forest-500" title="已校园认证" />
              ) : null}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function ListingGrid({ items, className }: { items: ListingCardData[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5", className)}>
      {items.map((item, index) => (
        <ListingCard key={item.id} listing={item} priority={index < 4} />
      ))}
    </div>
  );
}