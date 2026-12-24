"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-screen place-items-center bg-cream px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-coral-soft text-coral">
          <AlertTriangle className="h-9 w-9" />
        </span>
        <h1 className="mt-6 font-display text-2xl font-extrabold text-ink">页面开小差了</h1>
        <p className="mt-3 text-sm leading-7 text-ink-muted">
          可能是数据库或网络短暂不可用。可以重试一次，如果仍然失败，请稍后再来。
        </p>
        <div className="mt-7 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-forest-800 px-5 text-sm font-semibold text-paper transition hover:bg-forest-700"
          >
            <RotateCcw className="h-4 w-4" /> 重新加载
          </button>
          <Link href="/" className="inline-flex h-12 items-center rounded-xl border border-forest-900/15 bg-paper px-5 text-sm font-semibold text-ink">
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}