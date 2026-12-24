"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Compass, Search, UsersRound, X } from "lucide-react";
import { POST_CATEGORIES } from "@campus/shared";
import { cn } from "@/lib/utils";
import { CommunityCategoryIcon } from "./category-icon";

export function CommunityToolbar({
  tab,
  category,
  q,
  isLoggedIn,
}: {
  tab: "discover" | "following";
  category: string;
  q: string;
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(q);

  useEffect(() => {
    setQuery(q);
  }, [q]);

  function updateParams(updates: { tab?: string | null; category?: string | null; q?: string | null }) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    const next = params.toString();
    router.push(next ? `${pathname}?${next}` : pathname);
  }

  function switchTab(nextTab: "discover" | "following") {
    if (nextTab === tab) return;
    if (nextTab === "following" && !isLoggedIn) {
      router.push(`/login?next=${encodeURIComponent("/community?tab=following")}`);
      return;
    }
    updateParams({ tab: nextTab === "following" ? "following" : null });
  }

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    updateParams({ q: query.trim() || null });
  }

  const hasFilters = Boolean(category || q);

  return (
    <div className="sticky top-16 z-30 border-b border-forest-900/10 bg-cream/88 backdrop-blur-xl">
      <div className="container-page py-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex shrink-0 items-center gap-1 rounded-full border border-forest-900/10 bg-paper/85 p-1 shadow-sm">
            <button
              type="button"
              onClick={() => switchTab("discover")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition sm:px-4",
                tab === "discover"
                  ? "bg-[linear-gradient(120deg,#264134_0%,#1d352b_55%,#2e513f_100%)] text-paper shadow-[0_8px_18px_-12px_rgba(21,36,29,0.7)]"
                  : "text-ink-soft hover:bg-forest-50",
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              发现
            </button>
            <button
              type="button"
              onClick={() => switchTab("following")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition sm:px-4",
                tab === "following"
                  ? "bg-[linear-gradient(120deg,#264134_0%,#1d352b_55%,#2e513f_100%)] text-paper shadow-[0_8px_18px_-12px_rgba(21,36,29,0.7)]"
                  : "text-ink-soft hover:bg-forest-50",
              )}
            >
              <UsersRound className="h-3.5 w-3.5" />
              关注
            </button>
          </div>

          <form onSubmit={submitSearch} className="relative ml-auto min-w-0 flex-1 sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜笔记、经验、闲置"
              aria-label="搜索校园圈笔记"
              className="h-9 w-full rounded-full border border-forest-900/10 bg-paper/85 pl-9 pr-8 text-xs text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-forest-500 focus:bg-paper focus:ring-4 focus:ring-forest-500/10 sm:text-[13px]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  updateParams({ q: null });
                }}
                className="absolute right-2.5 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-forest-50 hover:text-ink"
                aria-label="清空搜索"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </form>
        </div>

        <div className="no-scrollbar -mx-4 mt-2.5 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => updateParams({ category: null })}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              !category
                ? "border-forest-900 bg-forest-900 text-paper"
                : "border-forest-900/10 bg-paper/70 text-ink-soft hover:border-forest-600/30 hover:bg-paper",
            )}
          >
            全部
          </button>
          {POST_CATEGORIES.map((item) => {
            const active = category === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => updateParams({ category: active ? null : item.value })}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                  active
                    ? "border-forest-900 bg-forest-900 text-paper"
                    : "border-forest-900/10 bg-paper/70 text-ink-soft hover:border-forest-600/30 hover:bg-paper",
                )}
              >
                <CommunityCategoryIcon category={item.value} className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                updateParams({ category: null, q: null });
              }}
              className="shrink-0 rounded-full px-2.5 py-1.5 text-xs text-ink-muted underline decoration-forest-900/20 underline-offset-4 hover:text-forest-800"
            >
              重置
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}