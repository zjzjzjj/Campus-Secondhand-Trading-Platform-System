import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowRight, ArrowUpRight, BellRing, Search, ShieldCheck, Sparkles } from "lucide-react";
import { announcements, getDb } from "@campus/db";
import { CAMPUS_NAME } from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityPosts } from "@/lib/community";
import { getCategories, getListingCards } from "@/lib/listings";
import { PostCard } from "@/components/community/post-card";
import { CategoryIcon } from "@/components/site/category-icon";
import { ListingGrid } from "@/components/site/listing-card";
import { Tide } from "@/components/site/tide";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [categories, latest, notices, feed] = await Promise.all([
    getCategories(true),
    getListingCards({ sort: "latest", pageSize: 8 }, user?.id),
    getDb().select().from(announcements).where(eq(announcements.isActive, true)),
    getCommunityPosts({ limit: 4 }, user?.id),
  ]);
  const top = categories.filter(c => c.parentId === null);
  return (
    <div className="container-page pb-6">
      <section className="tide-hero" aria-label="校园闲置集市">
        <Tide />
        <div className="relative min-w-0 md:w-[45%]">
          <div className="hidden items-center gap-3 text-xs font-medium tracking-wider text-forest-700 md:flex">
            <span className="h-px w-6 bg-current" />{CAMPUS_NAME} · 校园闲置集市
          </div>
          <h1>让闲置，<br className="hidden md:block" />在校园里<span className="text-[#125745]">继续发光</span>。</h1>
          <form action="/listings" className="flex min-w-0 items-center gap-2 rounded-xl bg-white/95 p-1 pl-3 shadow-sm focus-within:ring-2 focus-within:ring-[#39856c]">
            <Search size={18} className="shrink-0 text-ink-muted" />
            <input name="q" type="search" placeholder="搜教材、耳机、相机…" aria-label="搜索闲置"
              className="h-11 w-0 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted md:text-sm" />
            <button className="h-11 shrink-0 rounded-[9px] bg-[#236550] px-4 text-sm font-semibold text-white transition hover:bg-forest-800 active:scale-95 md:px-6">搜索</button>
          </form>
          <Link href="/listings#ai-advisor" aria-label="没想好买什么？试试 AI 选品助手" className="inline-flex min-h-11 items-center gap-1 text-xs text-[#103f36] hover:underline sm:text-sm">
            <Sparkles size={15}/> 没想好买什么？<strong>AI 帮我选</strong><ArrowUpRight size={15}/>
          </Link>
        </div>
        {top.some(c => c.slug === "books") && (
          <Link href="/listings?category=books" className="absolute bottom-1 right-3 flex min-h-11 items-center md:bottom-3 md:right-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-xs font-medium text-forest-900 transition hover:bg-white">
              期末特辑 · 逛教材 <ArrowUpRight size={16}/>
            </span>
          </Link>
        )}
      </section>

      <nav aria-label="按分类逛逛" className="grid grid-cols-3 border-b border-forest-900/10 py-1 md:grid-cols-6 md:py-3">
        {top.map(c => <Link key={c.id} href={`/listings?category=${c.slug}`}
          className="group flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-forest-800 transition hover:bg-forest-100/60 md:gap-2.5 md:text-sm">
          <CategoryIcon name={c.icon} className="size-4 shrink-0 transition group-hover:-translate-y-0.5 md:size-5"/>{c.name}
        </Link>)}
      </nav>

      <section>
        <div className="flex min-h-12 items-center justify-between md:min-h-16">
          <h2 className="text-lg font-bold tracking-tight md:text-2xl">最新上架</h2>
          <Link href="/listings" className="inline-flex min-h-11 items-center gap-2 text-xs text-ink-muted hover:text-forest-800 md:text-sm">查看全部 <ArrowRight size={16}/></Link>
        </div>
        {latest.items.length ? <ListingGrid items={latest.items} /> :
          <Link href="/sell" className="surface block p-8 text-center">还没有闲置，来发布第一件吧。</Link>}
      </section>
      {feed.items.length > 0 && <section className="mt-10 border-t border-forest-900/10 pt-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold md:text-2xl">校园圈新鲜事</h2>
          <Link href="/community" className="inline-flex items-center gap-2 text-sm text-forest-700">去刷校园圈 <ArrowRight size={16}/></Link>
        </div>
        <div className="columns-2 gap-3 sm:gap-4 lg:columns-4">
          {feed.items.map(post => <PostCard key={post.id} post={post} />)}
        </div>
      </section>}
      <section className="mt-10 grid gap-6 rounded-2xl bg-forest-50 p-6 text-sm leading-6 md:grid-cols-2">
        <div>
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><ShieldCheck size={18}/>安心交易指南</h2>
          <p>完成校园认证后，选择余额购买或预约面交。在校园公共区域验货，收到商品后再确认收货或出示面交码。</p>
          <Link href="/safety" className="mt-2 inline-block font-semibold text-forest-700 underline">查看安全指南</Link>
        </div>
        {notices.length > 0 && <div>
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><BellRing size={17}/>集市公告</h2>
          {notices.map(n => <details key={n.id} className="py-1"><summary className="cursor-pointer">{n.title}</summary><p className="py-2 text-ink-muted">{n.content}</p></details>)}
        </div>}
      </section>
    </div>
  );
}
