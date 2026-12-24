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

  return (
    <div className="pb-6">
      <section className="container-page pt-5 sm:pt-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 text-paper shadow-lift">
          <div className="paper-grid absolute inset-0 opacity-[0.16]" />
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-lime/20 blur-3xl" />
          <div className="absolute bottom-0 left-1/3 h-52 w-52 rounded-full bg-[#7ab8a0]/20 blur-3xl" />

          <div className="relative grid gap-10 p-7 sm:p-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6 lg:p-14">
            <div className="flex flex-col justify-center">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-medium tracking-wide text-lime backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" />
                青禾大学 · 校园闲置循环计划
              </div>
              <h1 className="mt-5 font-display text-[2.6rem] font-extrabold leading-[1.12] tracking-tight sm:text-6xl lg:text-[4.1rem]">
                让闲置，
                <br />
                在校园里
                <span className="relative ml-1 inline-block text-lime">
                  继续发光
                  <svg
                    className="absolute -bottom-2 left-0 h-3 w-full text-lime/70"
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

              <form action="/listings" className="mt-7 flex max-w-xl items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] p-1.5 backdrop-blur-md">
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
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-lime px-5 text-sm font-bold text-forest-950 transition hover:bg-lime-dark active:scale-[0.98]"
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
                    className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 transition hover:border-lime/50 hover:text-lime"
                  >
                    {tag.label}
                  </Link>
                ))}
              </div>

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
              <div className="absolute right-2 top-1 h-72 w-60 rotate-[4deg] rounded-[1.75rem] border border-white/15 bg-paper p-3 shadow-lift">
                {heroItems[0] ? (
                  <>
                    <img
                      src={heroItems[0].imageUrl ?? ""}
                      alt=""
                      className="aspect-[4/5] w-full rounded-2xl bg-forest-50 object-cover"
                    />
                    <div className="flex items-center justify-between px-1 pb-1 pt-3 text-ink">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{heroItems[0].title}</p>
                        <p className="mt-0.5 text-[10px] text-ink-muted">{heroItems[0].categoryName}</p>
                      </div>
                      <span className="font-display text-base font-extrabold text-forest-900">
                        {formatPrice(heroItems[0].priceCents)}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="absolute left-4 top-10 h-56 w-44 -rotate-[7deg] rounded-[1.5rem] border border-white/15 bg-paper p-3 shadow-lift">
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

              <div className="absolute bottom-1 right-24 h-44 w-48 -rotate-[2deg] rounded-2xl border border-forest-900/10 bg-lime p-3 text-forest-950 shadow-lift">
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

              <div className="absolute left-1 top-2 flex -rotate-6 items-center gap-2 rounded-2xl bg-paper px-3 py-2 text-xs font-semibold text-ink shadow-lift">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-forest-800 text-lime">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                校园认证 · 当面验货
              </div>
              </div>
          </div>

          {notices.length > 0 ? (
            <div className="relative flex items-center gap-3 border-t border-white/10 bg-forest-950/45 px-6 py-3 text-xs sm:px-10 lg:px-14">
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
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/listings?category=${category.slug}`}
              className="group flex flex-col items-center rounded-2xl border border-forest-900/10 bg-paper/80 px-3 py-4 text-center transition hover:-translate-y-0.5 hover:border-forest-700/25 hover:bg-paper hover:shadow-soft sm:py-5"
            >
              <span
                className="grid h-12 w-12 place-items-center rounded-2xl text-forest-900 transition group-hover:scale-105"
                style={{ backgroundColor: category.color }}
              >
                <CategoryIcon name={category.icon} className="h-5 w-5" />
              </span>
              <span className="mt-3 text-sm font-semibold text-ink">{category.name}</span>
              <span className="mt-1 hidden text-[11px] text-ink-muted sm:block">去逛逛 →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">
              <TrendingUp className="h-3.5 w-3.5" /> Editors&apos; picks
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">本周精选</h2>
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
            <p className="mt-1.5 text-sm text-ink-muted">学习经验、实习日常、食堂探店和正在出清的好物，都在同学们的分享里。</p>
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
            <div className="relative overflow-hidden bg-lime px-7 py-9 text-forest-950 sm:px-10 sm:py-12">
              <div className="paper-grid absolute inset-0 opacity-40" />
              <div className="relative">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-700">How it works</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight">
                  三个步骤，
                  <br />
                  完成一次安心的面交
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-6 text-forest-800/80">
                  不接在线支付，不碰资金。约在校园公共区域，当面验货、扫码确认，把风险降到最低。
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
                  title: "聊清楚细节，约定面交",
                  desc: "在站内沟通成色、配件和价格，选定双方都方便的时间和校园公共地点。",
                },
                {
                  icon: <Handshake className="h-5 w-5" />,
                  step: "03",
                  title: "当面验货，用交接码完成",
                  desc: "见面验货后，买家出示 6 位交接码，卖家核验即完成交易，双方可以互相评价。",
                },
              ].map((item) => (
                <div key={item.step} className="flex gap-4 py-6 first:pt-8 last:pb-8 sm:py-7">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest-50 text-forest-800">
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
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-forest-900/10 bg-forest-50/80 px-6 py-6 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest-800 text-lime">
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