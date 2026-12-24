import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getFavoriteListings } from "@/lib/listings";
import { ButtonLink } from "@/components/ui/button";
import { ListingGrid } from "@/components/site/listing-card";

export const metadata: Metadata = { title: "我的收藏" };

export default async function FavoritesPage() {
  const user = (await getCurrentUser())!;
  const items = await getFavoriteListings(user.id);
  return (
    <div>
      <div>
        <h2 className="font-display text-2xl font-extrabold text-ink">我的收藏</h2>
        <p className="mt-1 text-sm text-ink-muted">先收着，等想好了再约卖家面交。</p>
      </div>
      {items.length === 0 ? (
        <div className="surface mt-5 flex flex-col items-center px-6 py-14 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-coral-soft text-coral">
            <Heart className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-ink">还没有收藏任何闲置</h3>
          <p className="mt-1.5 max-w-sm text-sm text-ink-muted">在商品卡片右上角点一下爱心，就会出现在这里。</p>
          <ButtonLink href="/listings" variant="lime" size="md" className="mt-5">去逛逛集市</ButtonLink>
        </div>
      ) : (
        <div className="mt-5">
          <ListingGrid items={items} />
        </div>
      )}
    </div>
  );
}