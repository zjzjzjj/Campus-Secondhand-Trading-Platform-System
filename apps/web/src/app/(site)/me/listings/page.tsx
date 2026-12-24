import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Heart, Plus } from "lucide-react";
import { CONDITION_LABEL, LISTING_STATUS_LABEL, formatPrice, relativeTime } from "@campus/shared";
import { requireUser } from "@/lib/auth";
import { getSellerListings } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { MyListingActions } from "@/components/me/my-listing-actions";

export const metadata: Metadata = { title: "我的闲置" };

const tabs = [
  { key: "all", label: "全部" },
  { key: "live", label: "在售与预约" },
  { key: "draft", label: "草稿" },
  { key: "removed", label: "已下架" },
  { key: "sold", label: "已售出" },
];

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser("/me/listings");
  const { tab = "all" } = await searchParams;
  const all = await getSellerListings(user.id);

  const counts: Record<string, number> = {
    all: all.length,
    live: all.filter((item) => ["active", "reserved"].includes(item.status)).length,
    draft: all.filter((item) => item.status === "draft").length,
    removed: all.filter((item) => item.status === "removed").length,
    sold: all.filter((item) => item.status === "sold").length,
  };
  const filtered = all.filter((item) => {
    if (tab === "live") return ["active", "reserved"].includes(item.status);
    if (tab === "draft") return item.status === "draft";
    if (tab === "removed") return item.status === "removed";
    if (tab === "sold") return item.status === "sold";
    return true;
  });

  return (
    <div>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-ink">我的闲置</h2>
          <p className="mt-1 text-sm text-ink-muted">管理草稿、上下架和已经卖出的物品。</p>
        </div>
        <ButtonLink href="/sell" variant="lime" size="md"><Plus className="h-4 w-4" /> 发布新闲置</ButtonLink>
      </div>

      <div className="mt-5 flex gap-1.5 overflow-x-auto no-scrollbar">
        {tabs.map((item) => (
          <Link
            key={item.key}
            href={item.key === "all" ? "/me/listings" : `/me/listings?tab=${item.key}`}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              tab === item.key
                ? "border-forest-800 bg-forest-800 text-paper"
                : "border-forest-900/10 bg-paper text-ink-soft hover:border-forest-500",
            )}
          >
            {item.label}
            <span className={cn("rounded-full px-1.5 text-[10px]", tab === item.key ? "bg-white/15" : "bg-forest-50 text-ink-muted")}>
              {counts[item.key] ?? 0}
            </span>
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="surface mt-5 flex flex-col items-center px-6 py-14 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-600">
            <Plus className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-ink">这里还没有闲置</h3>
          <p className="mt-1.5 max-w-sm text-sm text-ink-muted">
            {tab === "all" ? "把不再需要的物品拍几张照片，挂在集市里试试看。" : "这个状态下暂时没有商品。"}
          </p>
          <ButtonLink href="/sell" variant="lime" size="md" className="mt-5">发布第一件闲置</ButtonLink>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((item) => (
            <article key={item.id} className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <Link href={`/listings/${item.id}`} className="relative h-40 w-full shrink-0 overflow-hidden rounded-2xl bg-forest-50 sm:h-28 sm:w-36">
                {item.imageUrl ? <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" /> : null}
                {item.status === "reserved" ? (
                  <span className="absolute left-2 top-2 rounded-full bg-forest-950/80 px-2 py-0.5 text-[10px] font-medium text-white">交易流程中</span>
                ) : null}
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={item.status === "active" ? "green" : item.status === "reserved" ? "amber" : item.status === "sold" ? "neutral" : item.status === "draft" ? "blue" : "red"}>
                    {LISTING_STATUS_LABEL[item.status] ?? item.status}
                  </Badge>
                  <span className="text-[11px] text-ink-muted">{item.categoryName} · {CONDITION_LABEL[item.condition] ?? item.condition}</span>
                </div>
                <Link href={`/listings/${item.id}`} className="mt-2 block truncate font-display text-base font-bold text-ink transition hover:text-forest-700">
                  {item.title}
                </Link>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                  <span className="font-display text-base font-extrabold text-forest-900">{formatPrice(item.priceCents)}</span>
                  <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" /> {item.viewCount} 浏览</span>
                  <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" /> {item.favoriteCount} 收藏</span>
                  <span>{relativeTime(item.updatedAt ?? item.createdAt)}更新</span>
                </div>
              </div>
              <div className="shrink-0 border-t border-forest-900/10 pt-3 sm:border-0 sm:pt-0">
                <MyListingActions listingId={item.id} status={item.status} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}