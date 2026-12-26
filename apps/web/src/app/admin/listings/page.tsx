import Link from "next/link";
import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { ExternalLink, Search } from "lucide-react";
import { categories, getDb, listings, users } from "@campus/db";
import { CONDITION_LABEL, LISTING_STATUS_LABEL, formatPrice, relativeTime } from "@campus/shared";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AdminActionButton } from "@/components/admin/admin-action-button";

const statusTabs = [
  { key: "all", label: "全部" },
  { key: "active", label: "在售" },
  { key: "reserved", label: "已预约" },
  { key: "sold", label: "已卖出" },
  { key: "removed", label: "已下架" },
  { key: "draft", label: "草稿" },
];

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q, status = "all" } = await searchParams;
  const keyword = q?.trim() ?? "";
  const conditions: SQL[] = [];
  if (status !== "all" && ["active", "reserved", "sold", "removed", "draft"].includes(status)) {
    conditions.push(eq(listings.status, status as "active"));
  }
  if (keyword) {
    conditions.push(or(like(listings.title, `%${keyword}%`), like(users.name, `%${keyword}%`))!);
  }
  const rows = await getDb()
    .select({
      listing: listings,
      sellerName: users.name,
      sellerEmail: users.email,
      sellerStatus: users.status,
      categoryName: categories.name,
      imageUrl: sql<string | null>`(select url from listing_images li where li.listing_id = ${listings.id} order by li.sort_order asc limit 1)`,
    })
    .from(listings)
    .innerJoin(users, eq(listings.sellerId, users.id))
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(listings.updatedAt), desc(listings.createdAt))
    .limit(100);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Listings</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">商品管理</h1>
          <p className="mt-2 text-sm text-ink-muted">巡查集市里的闲置，及时下架违规内容或恢复误操作商品。</p>
        </div>
        <form action="/admin/listings" className="flex w-full max-w-sm items-center gap-2 rounded-2xl border border-forest-900/10 bg-paper p-1.5 shadow-soft">
          {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
          <Search className="ml-2 h-4 w-4 shrink-0 text-ink-muted" />
          <input name="q" defaultValue={keyword} placeholder="搜索商品标题或卖家" className="h-9 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none" />
          <button type="submit" className="h-9 rounded-xl bg-forest-800 px-3.5 text-xs font-semibold text-paper">搜索</button>
        </form>
      </div>

      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-forest-900/10 bg-paper p-2 no-scrollbar">
        {statusTabs.map((tab) => (
          <Link
            key={tab.key}
            href={`/admin/listings${tab.key === "all" ? "" : `?status=${tab.key}`}${keyword ? `${tab.key === "all" ? "?" : "&"}q=${encodeURIComponent(keyword)}` : ""}`}
            className={cn(
              "shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition",
              status === tab.key ? "bg-forest-800 text-paper" : "text-ink-soft hover:bg-forest-50",
            )}
          >
            {tab.label}
          </Link>
        ))}
        <span className="ml-auto hidden shrink-0 items-center px-2 text-[11px] text-ink-muted sm:flex">共 {rows.length} 条结果</span>
      </div>

      <div className="surface overflow-hidden">
        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-ink-muted">没有符合条件的商品。</div>
        ) : (
          <div className="divide-y divide-forest-900/10">
            {rows.map(({ listing, sellerName, sellerEmail, sellerStatus, categoryName, imageUrl }) => (
              <article key={listing.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 flex-1 gap-3.5">
                  <Link href={`/listings/${listing.id}`} className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-forest-50">
                    {imageUrl ? <img src={imageUrl} alt="" className="h-full w-full object-cover" /> : null}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={listing.status === "active" ? "green" : listing.status === "reserved" ? "amber" : listing.status === "sold" ? "neutral" : listing.status === "draft" ? "blue" : "red"}>
                        {LISTING_STATUS_LABEL[listing.status] ?? listing.status}
                      </Badge>
                      <span className="text-[11px] text-ink-muted">{categoryName} · {CONDITION_LABEL[listing.condition]}</span>
                      {sellerStatus === "banned" ? <Badge tone="red">卖家已封禁</Badge> : null}
                    </div>
                    <Link href={`/listings/${listing.id}`} className="mt-1.5 block truncate text-sm font-bold text-ink hover:text-forest-700">
                      {listing.title}
                    </Link>
                    <p className="mt-1 text-xs text-ink-muted">
                      <span className="font-display font-extrabold text-forest-900">{formatPrice(listing.priceCents)}</span>
                      <span className="mx-1.5">·</span>{sellerName}（{sellerEmail}）
                      <span className="mx-1.5">·</span>{listing.viewCount} 浏览
                      <span className="mx-1.5">·</span>{relativeTime(listing.updatedAt)}更新
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <Link href={`/listings/${listing.id}`} className="inline-flex h-9 items-center gap-1 rounded-lg border border-forest-900/15 bg-paper px-3 text-xs font-medium text-ink hover:border-forest-600">
                    <ExternalLink className="h-3.5 w-3.5" /> 查看
                  </Link>
                  {listing.status === "removed" || listing.status === "draft" ? (
                    <AdminActionButton
                      endpoint={`/api/admin/listings/${listing.id}`}
                      payload={{ action: "restore", note: "管理员核实后恢复上架" }}
                      label="恢复上架"
                      successText="商品已恢复上架"
                      variant="lime"
                      size="sm"
                    />
                  ) : listing.status !== "sold" ? (
                    <AdminActionButton
                      endpoint={`/api/admin/listings/${listing.id}`}
                      payload={{ action: "remove", note: "管理员巡查发现违规内容" }}
                      label="下架"
                      successText="商品已下架"
                      confirmText={`确定下架「${listing.title}」吗？卖家会收到通知。`}
                      variant="outline"
                      size="sm"
                    />
                  ) : (
                    <span className="text-[11px] text-ink-muted">已成交，不可操作</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}