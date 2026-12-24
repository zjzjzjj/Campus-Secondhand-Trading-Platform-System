import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, ChevronRight, Filter, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import {
  CAMPUS_AREAS,
  CONDITIONS,
  CONDITION_LABEL,
  LISTING_CONDITIONS,
  SORT_OPTIONS,
  pageRange,
  type ListingSort,
} from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getCategories, getListingCards } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { ListingGrid } from "@/components/site/listing-card";
import { CategoryIcon } from "@/components/site/category-icon";
import { AiSearchAdvisor } from "@/components/site/ai-search-advisor";

export const metadata: Metadata = { title: "逛闲置" };

type Params = {
  q?: string;
  category?: string;
  condition?: string;
  area?: string;
  sort?: string;
  page?: string;
};

export default async function ListingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const sort = (SORT_OPTIONS.some((item) => item.value === params.sort) ? params.sort : "latest") as ListingSort;
  const condition = CONDITIONS.includes(params.condition as (typeof CONDITIONS)[number]) ? params.condition : undefined;
  const user = await getCurrentUser();
  const [categories, result] = await Promise.all([
    getCategories(true),
    getListingCards(
      {
        q: params.q,
        category: params.category,
        condition,
        area: params.area,
        sort,
        page,
      },
      user?.id,
    ),
  ]);

  const currentCategory = categories.find((item) => item.slug === params.category);
  const currentParent = currentCategory?.parentId
    ? categories.find((item) => item.id === currentCategory.parentId)
    : undefined;
  const activeTopCategoryId = currentParent?.id ?? (currentCategory?.parentId === null ? currentCategory?.id : undefined);
  const topCategories = categories.filter((item) => item.parentId === null);
  const hasFilters = Boolean(params.q || params.category || condition || params.area);

  function hrefWith(overrides: Partial<Params>) {
    const next: Params = {
      q: params.q,
      category: params.category,
      condition: params.condition,
      area: params.area,
      sort,
      page: String(page),
      ...overrides,
    };
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value && !(key === "page" && value === "1") && !(key === "sort" && value === "latest")) {
        search.set(key, value);
      }
    }
    const query = search.toString();
    return `/listings${query ? `?${query}` : ""}`;
  }

  const pages = pageRange(result.totalPages, page, 1);

  return (
    <div className="container-page pt-6 sm:pt-8">
      <nav className="flex items-center gap-1.5 text-xs text-ink-muted" aria-label="面包屑">
        <Link href="/" className="hover:text-forest-800">首页</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-ink-soft">逛闲置</span>
        {currentCategory ? (
          <>
            <ChevronRight className="h-3 w-3" />
            {currentParent ? (
              <>
                <Link href={`/listings?category=${currentParent.slug}`} className="hover:text-forest-800">
                  {currentParent.name}
                </Link>
                <ChevronRight className="h-3 w-3" />
              </>
            ) : null}
            <span className="text-forest-800">{currentCategory.name}</span>
          </>
        ) : null}
      </nav>

      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
            <span className="text-gradient-ink">
              {currentCategory ? currentCategory.name : params.q ? `“${params.q}” 的搜索结果` : "逛闲置"}
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {params.q
              ? "没有找到想要的？换个关键词，或者少选几个筛选条件。"
              : currentParent
                ? `${currentParent.name} · 当前共有 ${result.total} 件在售闲置`
                : currentCategory
                  ? `${currentCategory.name}大类 · 当前共有 ${result.total} 件在售闲置`
                  : "每一件闲置，都在等下一段校园故事。"}
          </p>
        </div>

        <form action="/listings" className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-forest-900/10 bg-paper p-1.5 shadow-soft">
          {params.category ? <input type="hidden" name="category" value={params.category} /> : null}
          {condition ? <input type="hidden" name="condition" value={condition} /> : null}
          {params.area ? <input type="hidden" name="area" value={params.area} /> : null}
          <Search className="ml-2.5 h-4 w-4 shrink-0 text-ink-muted" />
          <input
            name="q"
            defaultValue={params.q ?? ""}
            type="search"
            placeholder="再搜搜看，比如「台灯」"
            aria-label="搜索闲置"
            className="h-9 min-w-0 flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-ink-muted/70"
          />
          <button type="submit" className="h-9 shrink-0 rounded-xl bg-forest-800 px-4 text-xs font-semibold text-paper transition hover:bg-forest-700">
            搜索
          </button>
        </form>
      </div>

      <AiSearchAdvisor initialQuery={params.q ?? ""} />

      <div className="mt-7 grid gap-6 lg:grid-cols-[236px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <div className="surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  <SlidersHorizontal className="h-4 w-4 text-forest-600" /> 分类
                </h2>
                {hasFilters ? (
                  <Link href="/listings" className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-forest-800">
                    <RotateCcw className="h-3 w-3" /> 重置
                  </Link>
                ) : null}
              </div>
              <div className="mt-3 space-y-1">
                <Link
                  href={hrefWith({ category: undefined, page: "1" })}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3 py-2 text-sm transition",
                    !params.category ? "bg-forest-800 font-semibold text-paper" : "text-ink-soft hover:bg-forest-50",
                  )}
                >
                  全部闲置
                  {!params.category ? <span className="text-xs text-lime">{result.total}</span> : null}
                </Link>
                {topCategories.map((top) => {
                  const children = categories.filter((category) => category.parentId === top.id);
                  const activeTop = activeTopCategoryId === top.id;
                  const topActive = params.category === top.slug;
                  return (
                    <div key={top.id}>
                      <Link
                        href={hrefWith({ category: top.slug, page: "1" })}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition",
                          topActive
                            ? "bg-forest-800 font-semibold text-paper"
                            : activeTop
                              ? "bg-forest-50 font-semibold text-forest-900"
                              : "text-ink-soft hover:bg-forest-50",
                        )}
                      >
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-forest-900"
                          style={{ backgroundColor: topActive ? "rgba(255,255,255,0.14)" : top.color }}
                        >
                          <CategoryIcon name={top.icon} className="h-3.5 w-3.5" />
                        </span>
                        {top.name}
                        {children.length > 0 ? (
                          <ChevronDown
                            className={cn(
                              "ml-auto h-3.5 w-3.5 transition-transform",
                              activeTop ? "rotate-180 text-forest-600" : "text-ink-muted/50",
                            )}
                          />
                        ) : null}
                      </Link>
                      {activeTop && children.length > 0 ? (
                        <div className="ml-5 mt-1 space-y-0.5 border-l border-forest-900/10 pl-3">
                          {children.map((child) => {
                            const active = params.category === child.slug;
                            return (
                              <Link
                                key={child.id}
                                href={hrefWith({ category: child.slug, page: "1" })}
                                className={cn(
                                  "block rounded-lg px-2.5 py-1.5 text-[13px] transition",
                                  active
                                    ? "bg-forest-800 font-semibold text-paper"
                                    : "text-ink-soft hover:bg-forest-50 hover:text-forest-800",
                                )}
                              >
                                {child.name}
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="surface p-4">
              <h2 className="text-sm font-bold text-ink">成色</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <FilterPill href={hrefWith({ condition: undefined, page: "1" })} active={!condition}>
                  不限
                </FilterPill>
                {LISTING_CONDITIONS.map((item) => (
                  <FilterPill
                    key={item.value}
                    href={hrefWith({ condition: item.value, page: "1" })}
                    active={condition === item.value}
                  >
                    {item.label}
                  </FilterPill>
                ))}
              </div>
            </div>

            <div className="surface p-4">
              <h2 className="text-sm font-bold text-ink">校区区域</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <FilterPill href={hrefWith({ area: undefined, page: "1" })} active={!params.area}>
                  不限
                </FilterPill>
                {CAMPUS_AREAS.map((area) => (
                  <FilterPill key={area} href={hrefWith({ area, page: "1" })} active={params.area === area}>
                    {area}
                  </FilterPill>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-forest-900/10 bg-paper/75 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {SORT_OPTIONS.map((option) => (
                <Link
                  key={option.value}
                  href={hrefWith({ sort: option.value, page: "1" })}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                    sort === option.value
                      ? "bg-forest-800 text-paper"
                      : "text-ink-soft hover:bg-forest-50",
                  )}
                >
                  {option.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <details className="relative lg:hidden">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-forest-900/15 px-3 py-1.5 text-xs font-medium text-ink-soft">
                  <Filter className="h-3.5 w-3.5" /> 筛选
                </summary>
                <div className="absolute left-0 top-9 z-30 w-72 space-y-4 rounded-2xl border border-forest-900/10 bg-paper p-4 shadow-lift">
                  <div>
                    <p className="text-xs font-bold text-ink">分类</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <FilterPill href={hrefWith({ category: undefined, page: "1" })} active={!params.category}>
                        全部
                      </FilterPill>
                      {topCategories.map((top) => (
                        <FilterPill
                          key={top.id}
                          href={hrefWith({ category: top.slug, page: "1" })}
                          active={params.category === top.slug}
                        >
                          {top.name}
                        </FilterPill>
                      ))}
                    </div>
                    {activeTopCategoryId ? (
                      <div className="mt-2.5 rounded-xl bg-forest-50/70 p-2">
                        <p className="px-1 text-[11px] font-semibold text-forest-700">
                          {topCategories.find((item) => item.id === activeTopCategoryId)?.name} · 子分类
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {categories
                            .filter((category) => category.parentId === activeTopCategoryId)
                            .map((child) => (
                              <FilterPill
                                key={child.id}
                                href={hrefWith({ category: child.slug, page: "1" })}
                                active={params.category === child.slug}
                              >
                                {child.name}
                              </FilterPill>
                            ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink">成色</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {LISTING_CONDITIONS.map((item) => (
                        <FilterPill
                          key={item.value}
                          href={hrefWith({ condition: item.value, page: "1" })}
                          active={condition === item.value}
                        >
                          {item.label}
                        </FilterPill>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-ink">校区区域</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {CAMPUS_AREAS.map((area) => (
                        <FilterPill key={area} href={hrefWith({ area, page: "1" })} active={params.area === area}>
                          {area}
                        </FilterPill>
                      ))}
                    </div>
                  </div>
                </div>
              </details>
              <span className="text-xs text-ink-muted">
                共 <span className="font-semibold text-ink">{result.total}</span> 件闲置
              </span>
            </div>
          </div>

          {hasFilters ? (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {params.q ? (
                <ActiveFilter label={`关键词：${params.q}`} href={hrefWith({ q: undefined, page: "1" })} />
              ) : null}
              {currentCategory ? (
                <ActiveFilter
                  label={currentParent ? `${currentParent.name} / ${currentCategory.name}` : currentCategory.name}
                  href={hrefWith({ category: undefined, page: "1" })}
                />
              ) : null}
              {condition ? (
                <ActiveFilter label={CONDITION_LABEL[condition] ?? condition} href={hrefWith({ condition: undefined, page: "1" })} />
              ) : null}
              {params.area ? (
                <ActiveFilter label={params.area} href={hrefWith({ area: undefined, page: "1" })} />
              ) : null}
              <Link href="/listings" className="text-xs text-ink-muted underline underline-offset-2 hover:text-forest-800">
                清空全部
              </Link>
            </div>
          ) : null}

          {result.items.length > 0 ? (
            <>
              <ListingGrid items={result.items} />
              {result.totalPages > 1 ? (
                <nav className="mt-9 flex items-center justify-center gap-1.5" aria-label="分页">
                  <ButtonLink
                    href={hrefWith({ page: String(Math.max(1, page - 1)) })}
                    variant="outline"
                    size="sm"
                    className={cn(page <= 1 && "pointer-events-none opacity-40")}
                  >
                    上一页
                  </ButtonLink>
                  {pages.map((item) => (
                    <Link
                      key={item}
                      href={hrefWith({ page: String(item) })}
                      className={cn(
                        "grid h-9 w-9 place-items-center rounded-lg text-sm font-medium transition",
                        item === page ? "bg-forest-800 text-paper" : "text-ink-soft hover:bg-forest-50",
                      )}
                      aria-current={item === page ? "page" : undefined}
                    >
                      {item}
                    </Link>
                  ))}
                  <ButtonLink
                    href={hrefWith({ page: String(Math.min(result.totalPages, page + 1)) })}
                    variant="outline"
                    size="sm"
                    className={cn(page >= result.totalPages && "pointer-events-none opacity-40")}
                  >
                    下一页
                  </ButtonLink>
                </nav>
              ) : null}
            </>
          ) : (
            <div className="surface flex flex-col items-center px-6 py-16 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-600">
                <Search className="h-7 w-7" />
              </div>
              <h2 className="mt-5 font-display text-xl font-bold text-ink">没有找到符合条件的闲置</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
                试试换一个更短的关键词，或者清空部分筛选条件。也可以自己发布一条求购式的闲置描述。
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <ButtonLink href="/listings" variant="outline">清空筛选</ButtonLink>
                <ButtonLink href="/sell" variant="lime">发布一件闲置</ButtonLink>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterPill({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-medium transition",
        active
          ? "border-forest-800 bg-forest-800 text-paper"
          : "border-forest-900/10 bg-white text-ink-soft hover:border-forest-500",
      )}
    >
      {children}
    </Link>
  );
}

function ActiveFilter({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-full border border-forest-700/20 bg-forest-50 px-3 py-1 text-xs font-medium text-forest-800 transition hover:bg-forest-100"
    >
      {label}
      <X className="h-3 w-3" />
    </Link>
  );
}