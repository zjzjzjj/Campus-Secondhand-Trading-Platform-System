"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, Sparkles, WandSparkles } from "lucide-react";
import type { ListingCardData } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { ListingCard } from "./listing-card";

type AdvisorResponse = {
  summary: string;
  recommendations: string[];
  categoryLinks: { name: string; slug: string; href: string }[];
  suggestedQueries: { label: string; href: string }[];
  items: ListingCardData[];
  moreHref: string;
};

const QUICK_PROMPTS = [
  "我是大三计算机专业的，准备考研",
  "刚搬进宿舍，想布置一下书桌",
  "周末想约同学去露营拍照",
  "想开始健身，预算不多",
];

export function AiSearchAdvisor({ initialQuery = "" }: { initialQuery?: string }) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => {
      if (location.hash !== "#ai-advisor" || !details.current) return;
      details.current.open = true;
      details.current.querySelector("input")?.focus({ preventScroll: true });
      details.current.scrollIntoView({ block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AdvisorResponse | null>(null);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setError("多写几个字，比如你的专业、年级或想做的事情");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/search-advisor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "AI 选品助手暂时开小差了，请稍后再试");
      setResult(json.data as AdvisorResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI 选品助手暂时开小差了，请稍后再试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <details ref={details} id="ai-advisor" className="group/advisor mt-2 scroll-mt-20">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-forest-700">
        <Sparkles size={16}/>AI 选品助手
        <span className="text-xs font-normal text-ink-muted group-open/advisor:hidden">按预算和用途帮你挑选 ＋</span>
        <span className="hidden text-xs group-open/advisor:inline">收起 ↑</span>
      </summary>
      <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(125deg,#0d2b20_0%,#174c37_48%,#2c6b4a_100%)] p-[1px] shadow-[0_20px_50px_-24px_rgba(16,58,40,0.55)]">
        <div className="relative overflow-hidden rounded-[27px] px-5 py-6 text-paper sm:px-8 sm:py-7">
          <div
            className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(214,214,116,0.42),transparent_68%)] blur-2xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(88,196,160,0.35),transparent_70%)] blur-2xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]"
            aria-hidden
          />

          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-lime backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" />
                AI 选品助手
              </span>
              <h2 className="mt-3 font-display text-xl font-extrabold leading-snug tracking-tight sm:text-[26px]">
                说说你的身份和目标，帮你把合适的好物选出来
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-paper/70 sm:text-sm">
                不知道搜什么没关系。告诉 AI 你的年级、专业、兴趣或预算，它会结合在售闲置给出选品方向与具体推荐。
              </p>
            </div>
          </div>

          <form
            className="relative mt-5 flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(query);
            }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-4 backdrop-blur-md focus-within:border-lime/60 focus-within:bg-white/15">
              <WandSparkles className="h-4 w-4 shrink-0 text-lime" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={120}
                placeholder="例如：我是大三计算机专业的，准备考研"
                aria-label="描述你的需求"
                className="h-11 min-w-0 flex-1 bg-transparent text-sm text-paper outline-none placeholder:text-paper/45"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-lime px-5 text-sm font-bold text-forest-950 transition hover:bg-[#e4e38a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? "正在挑选…" : "帮我选一选"}
            </button>
          </form>

          <div className="relative mt-3.5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-paper/50">试试这样说</span>
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => {
                  setQuery(prompt);
                  void ask(prompt);
                }}
                className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-left text-[11px] text-paper/80 transition hover:border-lime/50 hover:bg-white/15 hover:text-paper disabled:opacity-50 sm:text-xs"
              >
                {prompt}
              </button>
            ))}
          </div>

          {error ? (
            <p className="relative mt-3 rounded-xl border border-red-200/30 bg-red-500/15 px-3 py-2 text-xs text-red-50" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      {result ? (
        <div className="animate-rise mt-4 rounded-[26px] border border-forest-900/10 bg-paper/92 p-4 shadow-soft sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-forest-600">
                <Sparkles className="h-3.5 w-3.5" /> 选品建议
              </p>
              <p className="mt-2 text-[15px] font-medium leading-7 text-ink sm:text-base">{result.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {result.recommendations.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-forest-700/15 bg-forest-50 px-3 py-1 text-xs font-medium text-forest-800"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:max-w-[46%] sm:justify-end">
              {result.categoryLinks.map((link) => (
                <Link
                  key={link.slug}
                  href={link.href}
                  className="inline-flex items-center gap-1 rounded-full border border-forest-900/10 bg-white px-3 py-1.5 text-xs font-medium text-ink-soft transition hover:border-forest-500 hover:text-forest-800"
                >
                  {link.name}
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              ))}
            </div>
          </div>

          {result.items.length > 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {result.items.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl bg-forest-50 px-4 py-3 text-sm text-ink-soft">
              暂时没有完全匹配的在售闲置，可以换个说法，或者看看下方全部闲置。
            </p>
          )}

          <div className="mt-5 flex flex-col gap-3 border-t border-forest-900/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-ink-muted">也可以直接搜</span>
              {result.suggestedQueries.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="rounded-full bg-forest-50 px-3 py-1.5 text-xs font-medium text-forest-800 transition hover:bg-forest-100"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <Link
              href={result.moreHref}
              className={cn(
                "inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-forest-700 transition hover:text-forest-900",
              )}
            >
              查看全部推荐 <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : null}
    </details>
  );
}