import Link from "next/link";
import { ArrowLeft, BadgeCheck, MessageCircleMore, ShieldCheck, Sparkles } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.02fr_0.98fr]">
      <aside className="relative hidden overflow-hidden bg-forest-950 p-10 text-paper lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="paper-grid absolute inset-0 opacity-[0.13]" />
        <div className="hero-mesh pointer-events-none absolute inset-[-18%] opacity-70" aria-hidden />
        <div className="absolute -left-20 top-1/3 h-80 w-80 rounded-full bg-lime/15 blur-3xl" />
        <div className="absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-[#78b79e]/20 blur-3xl" />
        <div className="absolute right-1/4 top-10 h-40 w-40 rounded-full bg-[#ffb99f]/15 blur-3xl" />

        <Link href="/" className="relative flex w-fit items-center gap-2.5">
          <span className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#effad0_0%,#d8f28b_48%,#9fe4cb_100%)] text-forest-950 shadow-[0_14px_30px_-12px_rgba(216,242,139,0.75)] transition duration-300 hover:-rotate-3 hover:scale-105">
            <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" aria-hidden>
              <path d="M16 25V12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M16 14c0-5 3.6-8.5 8.5-8.5 0 5-3.2 8.5-8.5 8.5Z" fill="currentColor" />
              <path d="M16 19c0-4-2.8-7-7-7 0 4.2 2.8 7 7 7Z" fill="currentColor" opacity=".72" />
            </svg>
          </span>
          <span>
            <span className="block font-display text-xl font-extrabold">青禾集市</span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.22em] text-forest-200/60">Campus Circular</span>
          </span>
        </Link>

        <div className="relative max-w-lg">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-lime">
            <Sparkles className="h-3.5 w-3.5" /> 只属于同校同学的闲置社区
          </p>
          <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.22] xl:text-[2.75rem]">
            好物不闲置，
            <br />
            让它在校园里
            <span className="text-gradient-prism">流转起来。</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-7 text-forest-50/70">
            一张写完的课桌、一本划满重点的教材、一辆陪你上课的自行车，都值得下一位同学继续使用。
          </p>

          <div className="mt-9 grid gap-3">
            {[
              { icon: <BadgeCheck className="h-4 w-4" />, text: "校园认证后才能发布和预约，同学之间更可信" },
              { icon: <MessageCircleMore className="h-4 w-4" />, text: "站内聊天直接约面交，不用交换其他联系方式" },
              { icon: <ShieldCheck className="h-4 w-4" />, text: "交接码确认交易完成，不涉及任何在线转账" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-sm text-forest-50/85 backdrop-blur-sm transition duration-300 hover:border-lime/25 hover:bg-white/[0.09]">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lime/15 text-lime ring-1 ring-lime/15">{item.icon}</span>
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-forest-100/45">© 2026 青禾集市 · 课程与作品集演示项目</p>
      </aside>

      <div className="relative flex flex-col bg-cream/75 backdrop-blur-[2px]">
        <div className="flex items-center justify-between p-5 sm:p-7 lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-800 text-lime">
              <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden>
                <path d="M16 25V12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M16 14c0-5 3.6-8.5 8.5-8.5 0 5-3.2 8.5-8.5 8.5Z" fill="currentColor" />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold">青禾集市</span>
          </Link>
        </div>
        <Link
          href="/"
          className="absolute right-5 top-5 z-10 hidden items-center gap-1.5 rounded-full border border-forest-900/10 bg-paper/80 px-3.5 py-2 text-xs font-medium text-ink-soft backdrop-blur transition hover:border-forest-700/30 hover:text-ink lg:inline-flex"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> 返回首页
        </Link>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:py-14">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  );
}