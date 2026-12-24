import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-cream px-6">
      <div className="relative max-w-md text-center">
        <div className="paper-grid absolute inset-0 -z-10 rounded-full opacity-40 blur-2xl" />
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-800 text-lime shadow-lift">
          <Compass className="h-9 w-9" />
        </span>
        <p className="mt-6 font-display text-6xl font-extrabold tracking-tight text-forest-900">404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">这个页面好像被谁淘走了</h1>
        <p className="mt-3 text-sm leading-7 text-ink-muted">
          链接可能已经失效，或者商品已经下架。回到集市看看其他闲置吧。
        </p>
        <Link href="/" className="mt-7 inline-flex h-12 items-center gap-2 rounded-xl bg-forest-800 px-6 text-sm font-semibold text-paper transition hover:bg-forest-700">
          <ArrowLeft className="h-4 w-4" /> 返回青禾集市
        </Link>
      </div>
    </div>
  );
}