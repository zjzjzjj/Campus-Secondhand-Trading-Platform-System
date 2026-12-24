import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BellRing,
  CalendarClock,
  ChevronRight,
  Compass,
  Handshake,
  MessageCircleMore,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { announcements as announcementsTable, getDb, listings as listingsTable, users as usersTable } from "@campus/db";
import { formatPrice } from "@campus/shared";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityPosts } from "@/lib/community";
import { getCategories, getListingCards } from "@/lib/listings";
import { PostCard } from "@/components/community/post-card";
import { ButtonLink } from "@/components/ui/button";
import { CategoryIcon } from "@/components/site/category-icon";
import { ListingGrid } from "@/components/site/listing-card";

export default async function HomePage() {
  const db = getDb();
  const user = await getCurrentUser();
  const [categories, latest, hot, notices, soldRows, verifiedRows, communityFeed] = await Promise.all([
    getCategories(true),
    getListingCards({ sort: "latest", pageSize: 12 }),
    getListingCards({ sort: "hot", pageSize: 4 }),
    db.select().from(announcementsTable).where(eq(announcementsTable.isActive, true)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(listingsTable)
      .where(eq(listingsTable.status, "sold")),
    db
      .select({ count: sql<number>`count(*)` })
      .from(usersTable)
      .where(and(eq(usersTable.verificationStatus, "verified"), eq(usersTable.status, "active"))),
    getCommunityPosts({ limit: 4 }, user?.id),
  ]);

  const activeCount = latest.total;
  const soldCount = Number(soldRows[0]?.count ?? 0);
  const memberCount = Number(verifiedRows[0]?.count ?? 0);
  const heroItems = latest.items.slice(0, 3).filter((item) => item.imageUrl);
  const featured = latest.items.slice(0, 4);
  const fresh = latest.items.slice(4, 12);
  const topCategories = categories.filter((category) => category.parentId === null);

  return (
    <div className="pb-6">
      <section className="container-page pt-5 sm:pt-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 text-paper shadow-[0_32px_78px_-36px_rgba(16,32,25,0.78)] ring-1 ring-white/10">
          <div className="hero-mesh pointer-events-none absolute inset-[-20%]" aria-hidden />
          <div className="paper-grid absolute inset-0 opacity-[0.14]" aria-hidden />
          <div className="hero-float-slow pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-lime/25 blur-3xl" aria-hidden />
          <div className="hero-float-slower pointer-events-none absolute bottom-0 left-1/3 h-52 w-52 rounded-full bg-[#8fe3d0]/25 blur-3xl" aria-hidden />
          <div className="hero-float pointer-events-none absolute bottom-16 right-1/4 h-32 w-32 rounded-full bg-[#ffb99f]/15 blur-2xl" aria-hidden />
          <span className="hero-spark pointer-events-none absolute right-[6%] top-9 hidden h-1.5 w-1.5 rounded-full bg-lime shadow-[0_0_12px_2px_rgba(216,242,139,0.7)] lg:block" aria-hidden />
          <span className="hero-spark pointer-events-none absolute left-[56%] top-16 hidden h-1 w-1 rounded-full bg-[#8fe3d0] shadow-[0_0_10px_2px_rgba(143,227,208,0.7)] [animation-delay:1.2s] lg:block" aria-hidden />
          <span className="hero-spark pointer-events-none absolute bottom-24 right-[38%] hidden h-1 w-1 rounded-full bg-[#ffb99f] shadow-[0_0_10px_2px_rgba(255,185,159,0.7)] [animation-delay:2.1s] lg:block" aria-hidden />

          <div className="relative grid gap-10 p-7 sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-6 lg:p-14">
            <div className="flex flex-col justify-center">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-lime/25 bg-[linear-gradient(110deg,rgba(255,255,255,0.12),rgba(216,242,139,0.14),rgba(255,255,255,0.06))] px-3 py-1.5 text-[11px] font-medium tracking-wide text-lime shadow-[0_0_28px_-10px_rgba(216,242,139,0.65)] backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" />
                青禾大学 · 校园闲置循环计划
              </div>
              <h1 className="mt-5 font-display text-[2.6rem] font-extrabold leading-[1.12] tracking-tight sm:text-5xl md:text-6xl lg:text-[3rem] xl:text-[3.8rem]">
                让闲置，
                <br />
                在校园里
                <span className="relative ml-1 inline-block">
                  <span className="text-gradient-prism">继续发光</span>
                  <svg
                    className="absolute -bottom-2 left-0 h-3 w-full text-lime/70 drop-shadow-[0_0_8px_rgba(216,242,139,0.45)]"
                    viewBox="0 0 220 12"
                    preserveAspectRatio="none"
                    aria-hidden
                  >
                    <path d="M3 9C45 2 128 2 217 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
                。
              </h1>
              <p className="mt-6 max-w-lg text-[15px] leading-7 text-forest-50/75">
                毕业出清、换季断舍离、淘一本写满笔记的旧书。和同校同学面对面验货，少一点浪费，多一点真实的校园连接。
              </p>

              <form action="/listings" className="mt-7 flex max-w-xl items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] p-1.5 backdrop-blur-md transition duration-300 focus-within:border-lime/40 focus-within:bg-white/[0.11] focus-within:shadow-[0_0_0_5px_rgba(216,242,139,0.08)]">
                <Search className="ml-3 h-[18px] w-[18px] shrink-0 text-forest-100/60" />
                <input
                  name="q"
                  type="search"
                  placeholder="今天想淘点什么？"
                  aria-label="搜索闲置"
                  className="h-11 min-w-0 flex-1 bg-transparent px-2 text-sm text-white outline-none placeholder:text-forest-100/50"
                />
                <button
                  type="submit"
                  className="btn-shine inline-flex h-11 items-center gap-1.5 rounded-xl bg-[linear-gradient(120deg,#d8f28b_0%,#effad0_45%,#a9e6c9_100%)] px-5 text-sm font-bold text-forest-950 shadow-[0_10px_24px_-12px_rgba(216,242,139,0.85)] transition duration-300 hover:brightness-105 active:scale-[0.98]"
                >
                  去逛逛
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-forest-100/65">
                <span className="mr-1">大家在搜</span>
                {[
                  { label: "期末教材", href: "/listings?category=books" },
                  { label: "降噪耳机", href: "/listings?q=耳机" },
                  { label: "通勤自行车", href: "/listings?q=自行车" },
                  { label: "宿舍好物", href: "/listings?category=daily" },
                ].map((tag) => (
                  <Link
                    key={tag.label}
                    href={tag.href}
                    className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 transition duration-300 hover:border-lime/50 hover:bg-white/[0.1] hover:text-lime hover:shadow-[0_0_18px_-8px_rgba(216,242,139,0.6)]"
                  >
                    {tag.label}
                  </Link>
                ))}
              </div>

              <Link
                href="/listings#ai-advisor"
                className="group mt-5 flex max-w-xl items-center gap-3 rounded-2xl border border-lime/25 bg-[linear-gradient(110deg,rgba(216,242,139,0.14),rgba(143,227,208,0.08))] px-4 py-3 text-left backdrop-blur-sm transition duration-300 hover:border-lime/55 hover:bg-[linear-gradient(110deg,rgba(216,242,139,0.2),rgba(143,227,208,0.12))]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime text-forest-950 shadow-[0_8px_20px_-10px_rgba(216,242,139,0.9)]">
                  <Sparkles className="h-4.5 w-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-paper">不知道搜什么？试试 AI 选品助手</span>
                  <span className="mt-0.5 block truncate text-[11px] text-forest-100/65">
                    输入「我是大三计算机专业的，准备考研」直接获取选品推荐
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-lime transition group-hover:translate-x-1" />
              </Link>

              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm">
                <div>
                  <span className="font-display text-2xl font-bold text-white">{activeCount}</span>
                  <span className="ml-1.5 text-forest-100/65">件闲置在售</span>
                </div>
                <div className="h-5 w-px bg-white/15" />
                <div>
                  <span className="font-display text-2xl font-bold text-white">{memberCount}</span>
                  <span className="ml-1.5 text-forest-100/65">位认证同学</span>
                </div>
                <div className="h-5 w-px bg-white/15" />
                <div>
                  <span className="font-display text-2xl font-bold text-white">{soldCount}</span>
                  <span className="ml-1.5 text-forest-100/65">次面交完成</span>
                </div>
              </div>
            </div>

            <div className="relative hidden min-h-[430px] lg:block" aria-hidden>
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_140deg,rgba(216,242,139,0.4),rgba(143,227,208,0.3),rgba(255,185,159,0.28),rgba(199,182,255,0.3),rgba(216,242,139,0.4))] opacity-55 blur-3xl" />
              <div className="hero-float group absolute right-0 top-0 flex h-[17rem] w-56 rotate-[4deg] flex-col rounded-[1.75rem] border border-white/25 bg-paper p-3 shadow-lift ring-1 ring-white/40">
                {heroItems[0] ? (
                  <>
                    <div className="media-shine relative min-h-0 flex-1 overflow-hidden rounded-2xl">
                      <img
                        src={heroItems[0].imageUrl ?? ""}
                        alt=""
                        className="h-full w-full rounded-2xl bg-forest-50 object-cover"
                      />
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-2 px-1 pb-0.5 pt-3 text-ink">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{heroItems[0].title}</p>
                        <p className="mt-0.5 text-[10px] text-ink-muted">{heroItems[0].categoryName}</p>
                      </div>
                      <span className="shrink-0 font-display text-base font-extrabold text-forest-900">
                        {formatPrice(heroItems[0].priceCents)}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="hero-float-slow absolute left-2 top-12 h-56 w-44 -rotate-[7deg] rounded-[1.5rem] border border-white/25 bg-paper p-3 shadow-lift ring-1 ring-white/40">
                {heroItems[1] ? (
                  <>
                    <img
                      src={heroItems[1].imageUrl ?? ""}
                      alt=""
                      className="aspect-square w-full rounded-xl bg-forest-50 object-cover"
                    />
                    <div className="px-1 pt-2.5 text-ink">
                      <p className="truncate text-[11px] font-semibold">{heroItems[1].title}</p>
                      <p className="mt-1 font-display text-sm font-extrabold text-forest-900">
                        {formatPrice(heroItems[1].priceCents)}
                      </p>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="hero-float-slower absolute bottom-0 right-8 h-40 w-48 -rotate-[2deg] rounded-2xl border border-forest-900/10 bg-[linear-gradient(135deg,#effad0_0%,#d8f28b_46%,#b2e7cb_100%)] p-3 text-forest-950 shadow-[0_22px_46px_-22px_rgba(216,242,139,0.55)] ring-1 ring-white/50">
                {heroItems[2] ? (
                  <div className="flex h-full items-center gap-3">
                    <img
                      src={heroItems[2].imageUrl ?? ""}
                      alt=""
                      className="h-full w-24 rounded-xl bg-white/60 object-cover"
                    />
                    <div className="min-w-0">
                      <span className="rounded-full bg-forest-950 px-2 py-0.5 text-[9px] font-bold text-lime">刚刚上新</span>
                      <p className="mt-2 line-clamp-2 text-xs font-bold leading-5">{heroItems[2].title}</p>
                      <p className="mt-1.5 font-display text-lg font-extrabold">{formatPrice(heroItems[2].priceCents)}</p>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="hero-float absolute left-1 top-2 flex -rotate-6 items-center gap-2 rounded-2xl bg-paper px-3 py-2 text-xs font-semibold text-ink shadow-lift ring-1 ring-white/50">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-forest-800 text-lime">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                校园认证 · 当面验货
              </div>
              </div>
          </div>

          {notices.length > 0 ? (
            <div className="relative flex items-center gap-3 border-t border-white/10 bg-gradient-to-r from-forest-950/60 via-forest-950/40 to-forest-950/55 px-6 py-3 text-xs sm:px-10 lg:px-14">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lime/15 px-2.5 py-1 font-semibold text-lime">
                <BellRing className="h-3.5 w-3.5" />
                集市公告
              </span>
              <div className="flex min-w-0 gap-6 overflow-hidden">
                {notices.slice(0, 2).map((notice) => (
                  <p key={notice.id} className="truncate text-forest-50/75">
                    <span className="font-medium text-forest-50">{notice.title}</span>
                    <span className="mx-2 text-forest-100/30">/</span>
                    {notice.content}
                  </p>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="container-page mt-10 sm:mt-12">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Browse by category</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">按分类逛逛</h2>
          </div>
          <Link href="/listings" className="hidden items-center gap-1 text-sm font-medium text-forest-700 hover:text-forest-900 sm:inline-flex">
            全部分类 <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {topCategories.map((category) => {
            const children = categories.filter((item) => item.parentId === category.id).slice(0, 3);
            return (
              <Link
                key={category.id}
                href={`/listings?category=${category.slug}`}
                className="group relative flex flex-col items-center overflow-hidden rounded-2xl border border-forest-900/10 bg-paper/80 px-3 py-4 text-center transition duration-300 hover:-translate-y-1 hover:border-forest-700/25 hover:bg-paper hover:shadow-[0_18px_38px_-24px_rgba(21,36,29,0.45)] sm:py-5"
              >
                <span
                  className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-forest-400/70 to-transparent opacity-0 transition duration-300 group-hover:opacity-100"
                  aria-hidden
                />
                <span
                  className="grid h-12 w-12 place-items-center rounded-2xl text-forest-900 shadow-sm transition duration-300 group-hover:-rotate-3 group-hover:scale-110 group-hover:shadow-[0_10px_20px_-12px_rgba(21,36,29,0.5)]"
                  style={{ backgroundColor: category.color }}
                >
                  <CategoryIcon name={category.icon} className="h-5 w-5" />
                </span>
                <span className="mt-3 text-sm font-semibold text-ink transition group-hover:text-forest-900">{category.name}</span>
                <span className="mt-1 line-clamp-1 text-[10px] text-ink-muted transition duration-300 group-hover:text-forest-700">
                  {children.length > 0 ? children.map((item) => item.name).join(" · ") : "去逛逛 →"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">
              <TrendingUp className="h-3.5 w-3.5" /> Editors&apos; picks
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">本周精选</h2>
            <div className="mt-2">
              <span className="section-chip">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-dark shadow-[0_0_8px_rgba(196,227,107,0.9)]" aria-hidden />
                每周更新
              </span>
            </div>
          </div>
          <Link href="/listings" className="inline-flex items-center gap-1 text-sm font-medium text-forest-700 hover:text-forest-900">
            查看全部 <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        {featured.length > 0 ? (
          <ListingGrid items={featured} className="md:grid-cols-2 lg:grid-cols-4" />
        ) : (
          <div className="surface p-10 text-center text-sm text-ink-muted">还没有闲置，来发布第一件吧。</div>
        )}
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">
              <Compass className="h-3.5 w-3.5" /> Campus circle
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">校园圈新鲜事</h2>
            <div className="mt-2">
              <span className="section-chip">
                <span className="relative flex h-1.5 w-1.5" aria-hidden>
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral/60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-coral" />
                </span>
                同学正在分享
              </span>
            </div>
            <p className="mt-2.5 text-sm text-ink-muted">学习经验、实习日常、食堂探店和正在出清的好物，都在同学们的分享里。</p>
          </div>
          <Link href="/community" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-forest-700 hover:text-forest-900">
            去刷校园圈 <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        {communityFeed.items.length > 0 ? (
          <div className="columns-2 gap-3 sm:gap-4 lg:columns-4">
            {communityFeed.items.map((post, index) => (
              <PostCard key={post.id} post={post} priority={index < 2} />
            ))}
          </div>
        ) : (
          <div className="surface p-10 text-center text-sm text-ink-muted">校园圈还没有笔记，去发布第一条吧。</div>
        )}
      </section>

      <section className="container-page mt-14">
        <div className="overflow-hidden rounded-[2rem] border border-forest-900/10 bg-paper shadow-card">
          <div className="grid gap-0 lg:grid-cols-[0.92fr_1.08fr]">
            <div className="relative overflow-hidden bg-[linear-gradient(135deg,#effad0_0%,#d8f28b_48%,#b8e8cb_100%)] px-7 py-9 text-forest-950 sm:px-10 sm:py-12">
              <div className="paper-grid absolute inset-0 opacity-40" />
              <div className="hero-float-slow pointer-events-none absolute -right-14 -top-16 h-48 w-48 rounded-full bg-white/45 blur-3xl" aria-hidden />
              <div className="hero-float-slower pointer-events-none absolute -bottom-20 left-1/3 h-44 w-44 rounded-full bg-[#8fe3d0]/45 blur-3xl" aria-hidden />
              <div className="hero-float pointer-events-none absolute right-1/4 top-1/2 h-24 w-24 rounded-full bg-[#ffb99f]/35 blur-2xl" aria-hidden />
              <div className="relative">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-700">How it works</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight">
                  三个步骤，
                  <br />
                  完成一次安心的交易
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-6 text-forest-800/80">
                  支持余额直购与面交预约，支付成功后商品立即下架；约在校园公共区域验货，收到物品再确认收货。
                </p>
                <ButtonLink href="/sell" className="mt-7 bg-forest-950 text-lime hover:bg-forest-900" size="lg">
                  发布我的闲置
                  <ArrowRight className="h-4 w-4" />
                </ButtonLink>
              </div>
            </div>
            <div className="divide-y divide-forest-900/10 px-7 sm:px-10">
              {[
                {
                  icon: <BadgeCheck className="h-5 w-5" />,
                  step: "01",
                  title: "完成校园认证，再发布",
                  desc: "填写学校与学号，由管理员核验后点亮认证标识，让同学更愿意和你交易。",
                },
                {
                  icon: <MessageCircleMore className="h-5 w-5" />,
                  step: "02",
                  title: "聊清楚细节，选择交易方式",
                  desc: "用余额直接购买，或和卖家约定面交时间地点；支付后可在站内消息里协商线下交付。",
                },
                {
                  icon: <Handshake className="h-5 w-5" />,
                  step: "03",
                  title: "当面验货，确认后完成",
                  desc: "面交出示 6 位交接码完成；余额购买在收到物品后点击确认收货。完成后双方可以互相评价。",
                },
              ].map((item) => (
                <div key={item.step} className="group flex gap-4 py-6 first:pt-8 last:pb-8 sm:py-7">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest-50 text-forest-800 transition duration-300 group-hover:scale-105 group-hover:bg-gradient-to-br group-hover:from-forest-50 group-hover:to-lime-soft group-hover:shadow-soft">
                    {item.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xs font-bold text-forest-500">{item.step}</span>
                      <h3 className="text-[15px] font-bold text-ink">{item.title}</h3>
                    </div>
                    <p className="mt-1.5 text-sm leading-6 text-ink-muted">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="container-page mt-14">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Fresh on campus</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">新鲜上架</h2>
          </div>
          <Link href="/listings?sort=latest" className="inline-flex items-center gap-1 text-sm font-medium text-forest-700 hover:text-forest-900">
            更多闲置 <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {fresh.length > 0 ? (
          <ListingGrid items={fresh} />
        ) : (
          <div className="surface p-10 text-center text-sm text-ink-muted">暂时没有更多了。</div>
        )}
      </section>

      <section className="container-page mt-14">
        <div className="relative flex flex-col items-start justify-between gap-5 overflow-hidden rounded-3xl border border-forest-900/10 bg-[linear-gradient(120deg,rgba(241,246,242,0.95),rgba(255,253,248,0.92)_48%,rgba(239,250,208,0.72))] px-6 py-6 shadow-card sm:flex-row sm:items-center sm:px-8">
          <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-[#8fe3d0]/25 blur-3xl" aria-hidden />
          <div className="relative flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,#264134_0%,#3a664e_55%,#4d7f62_100%)] text-lime shadow-[0_12px_24px_-14px_rgba(21,36,29,0.6)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-ink">第一次在集市交易？先花一分钟看看安全指南</h3>
              <p className="mt-1 text-sm text-ink-muted">公共区域见面、现场验货、拒绝任何提前转账或陌生链接。</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 text-xs text-forest-700 sm:inline-flex">
              <CalendarClock className="h-3.5 w-3.5" /> 平均 1 天内确认面交
            </span>
            <ButtonLink href="/safety" variant="outline" size="sm">
              查看指南
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}