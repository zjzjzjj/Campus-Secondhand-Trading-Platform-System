"use client";

import { useState } from "react";
import { Calculator, Check, Loader2, PenLine, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { CONDITION_LABEL } from "@campus/shared";
import { cn } from "@/lib/utils";

type AiAction = "generate" | "optimize" | "estimate";

type AiResult =
  | { action: "generate" | "optimize"; description: string }
  | { action: "estimate"; minPrice: number; maxPrice: number; suggestedPrice: number; reason: string };

type Props = {
  title: string;
  description: string;
  categoryName: string;
  condition: "new" | "like_new" | "good" | "fair";
  price: string;
  originalPrice: string;
  campusArea: string;
  onApplyDescription: (value: string) => void;
  onApplyPrice: (value: string) => void;
};

function toNumberOrNull(value: string) {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function AiListingAssistant({
  title,
  description,
  categoryName,
  condition,
  price,
  originalPrice,
  campusArea,
  onApplyDescription,
  onApplyPrice,
}: Props) {
  const [extraPrompt, setExtraPrompt] = useState("");
  const [loading, setLoading] = useState<AiAction | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const busy = loading !== null;
  const canGenerate = title.trim().length >= 2 || extraPrompt.trim().length >= 4;
  const canOptimize = description.trim().length >= 10;
  const canEstimate = title.trim().length >= 2 || extraPrompt.trim().length >= 4;

  async function run(action: AiAction) {
    setError(null);
    if (action === "generate" || action === "estimate") {
      if (!(action === "generate" ? canGenerate : canEstimate)) {
        const message = "先填写商品标题，或在下方补充一句物品信息";
        setError(message);
        toast.error(message);
        return;
      }
    }
    if (action === "optimize" && !canOptimize) {
      const message = "先写一段描述，或点「帮我写描述」生成初稿";
      setError(message);
      toast.error(message);
      return;
    }

    setLoading(action);
    setResult(null);
    setApplied(false);
    try {
      const response = await fetch("/api/ai/listing-assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action,
          title,
          description: action === "generate" ? "" : description,
          categoryName,
          condition: CONDITION_LABEL[condition] ?? condition,
          priceYuan: toNumberOrNull(price),
          originalPriceYuan: toNumberOrNull(originalPrice),
          campusArea,
          extraPrompt,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        throw new Error(json.error ?? "AI 助手暂时不可用，请稍后再试");
      }
      if (action === "estimate") {
        const data = json.data as { minPrice: number; maxPrice: number; suggestedPrice: number; reason?: string };
        setResult({ action, minPrice: data.minPrice, maxPrice: data.maxPrice, suggestedPrice: data.suggestedPrice, reason: data.reason ?? "" });
        toast.success("估价格已生成");
      } else {
        const data = json.data as { description: string };
        setResult({ action, description: data.description });
        toast.success(action === "generate" ? "商品描述已生成" : "描述优化完成");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI 助手暂时不可用，请稍后再试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(null);
    }
  }

  return (
    <section className="relative overflow-hidden rounded-[1.75rem] border border-forest-900/10 bg-forest-950 p-5 text-paper shadow-card sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-[#7ab8a0]/15 blur-3xl" aria-hidden />

      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime text-forest-950 shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-paper">AI 发布小助手</h2>
              <p className="mt-0.5 text-[11px] text-paper/60">写商品描述 · 优化文案 · 估算合理价格</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-medium tracking-wide text-paper/80">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden />
            GLM-4.7-Flash
          </span>
        </div>

        <p className="mt-3.5 text-xs leading-5 text-paper/70">
          先填写标题、成色或价格，也可以直接告诉我这是什么。AI 会结合当前表单信息帮你写描述、润色文案，或参考校园二手行情给出估价。
        </p>

        <div className="mt-4">
          <label htmlFor="ai-extra-prompt" className="text-[11px] font-medium text-paper/65">
            补充信息（选填）
          </label>
          <input
            id="ai-extra-prompt"
            type="text"
            value={extraPrompt}
            onChange={(event) => setExtraPrompt(event.target.value)}
            maxLength={200}
            placeholder="例如：用了两年，带原装充电器和保护壳，右下角有轻微划痕"
            disabled={busy}
            className="mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3.5 text-sm text-paper placeholder:text-paper/40 outline-none transition focus:border-lime/60 focus:bg-white/15 disabled:opacity-60"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="AI 助手操作">
          <button
            type="button"
            onClick={() => run("generate")}
            disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-lime px-4 text-xs font-semibold text-forest-950 transition hover:bg-lime/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading === "generate" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            {loading === "generate" ? "正在写描述…" : "帮我写描述"}
          </button>
          <button
            type="button"
            onClick={() => run("optimize")}
            disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-medium text-paper transition hover:border-white/25 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading === "optimize" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PenLine className="h-3.5 w-3.5" />}
            {loading === "optimize" ? "正在优化…" : "优化描述"}
          </button>
          <button
            type="button"
            onClick={() => run("estimate")}
            disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-medium text-paper transition hover:border-white/25 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading === "estimate" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Calculator className="h-3.5 w-3.5" />}
            {loading === "estimate" ? "正在估价…" : "帮我估价"}
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-xl border border-coral/30 bg-coral/15 px-3.5 py-2.5 text-xs leading-5 text-[#ffd9cf]">
            {error}
          </p>
        ) : null}

        {result ? (
          <div className="mt-4 rounded-2xl border border-forest-900/10 bg-[#fffdf8] p-4 text-ink" aria-live="polite">
            {result.action === "estimate" ? (
              <>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-ink-muted">AI 建议成交价</p>
                    <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-forest-900">
                      ¥{result.suggestedPrice}
                    </p>
                  </div>
                  <div className="rounded-xl bg-forest-50 px-3 py-2 text-right">
                    <p className="text-[10px] text-ink-muted">合理区间</p>
                    <p className="mt-0.5 text-sm font-semibold text-forest-800">¥{result.minPrice} – ¥{result.maxPrice}</p>
                  </div>
                </div>
                {result.reason ? (
                  <p className="mt-3 rounded-xl bg-cream px-3.5 py-2.5 text-xs leading-5 text-ink-soft">{result.reason}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyPrice(String(result.suggestedPrice));
                      setApplied(true);
                      toast.success(`已采用建议价 ¥${result.suggestedPrice}`);
                    }}
                    disabled={applied || busy}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition",
                      applied
                        ? "bg-forest-50 text-forest-700"
                        : "bg-forest-800 text-paper hover:bg-forest-700 disabled:opacity-60",
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {applied ? `已采用 ¥${result.suggestedPrice}` : `采用建议价 ¥${result.suggestedPrice}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => run("estimate")}
                    disabled={busy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-forest-900/10 bg-white px-3.5 text-xs font-medium text-ink-soft transition hover:border-forest-500 disabled:opacity-60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> 重新估价
                  </button>
                </div>
                <p className="mt-2.5 text-[10px] text-ink-muted">估价仅供参考，请结合实物成色、配件和同学意向调整。</p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-ink-muted">
                    {result.action === "generate" ? "AI 生成的商品描述" : "AI 优化后的商品描述"}
                  </p>
                  <span className="text-[10px] text-ink-muted">{result.description.length} 字</span>
                </div>
                <p className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                  {result.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyDescription(result.description);
                      setApplied(true);
                      toast.success("已应用到商品描述");
                    }}
                    disabled={applied || busy}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition",
                      applied
                        ? "bg-forest-50 text-forest-700"
                        : "bg-forest-800 text-paper hover:bg-forest-700 disabled:opacity-60",
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {applied ? "已应用到描述" : result.action === "optimize" ? "采用优化后的描述" : "采用这段描述"}
                  </button>
                  <button
                    type="button"
                    onClick={() => run(result.action)}
                    disabled={busy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-forest-900/10 bg-white px-3.5 text-xs font-medium text-ink-soft transition hover:border-forest-500 disabled:opacity-60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> 再来一版
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}

        <p className="mt-3 flex items-center gap-1.5 text-[10px] leading-4 text-paper/50">
          <Sparkles className="h-3 w-3 shrink-0" />
          AI 生成内容仅供参考，发布前请核对成色、配件与价格，确保描述真实。
        </p>
      </div>
    </section>
  );
}