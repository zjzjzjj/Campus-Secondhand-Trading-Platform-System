"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Calculator, Check, Loader2, PenLine, RefreshCw, ScanSearch, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { CONDITION_LABEL } from "@campus/shared";
import { cn } from "@/lib/utils";

type AiAction = "generate" | "optimize" | "estimate";

type AiResult =
  | { action: "generate" | "optimize"; description: string }
  | { action: "estimate"; minPrice: number; maxPrice: number; suggestedPrice: number; reason: string };

type ListingCondition = "new" | "like_new" | "good" | "fair";

type VisionListingResult = {
  mode: "listing";
  title: string;
  description: string;
  categoryId: number;
  categoryName: string;
  condition: ListingCondition;
  conditionNote?: string;
  visionModel: string;
  textModel: string;
  visionFallbackUsed?: boolean;
};

type Props = {
  title: string;
  description: string;
  categoryName: string;
  condition: ListingCondition;
  price: string;
  originalPrice: string;
  campusArea: string;
  images: string[];
  onApplyTitle: (value: string) => void;
  onApplyDescription: (value: string) => void;
  onApplyCategoryId: (value: number) => void;
  onApplyCondition: (value: ListingCondition) => void;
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
  images,
  onApplyTitle,
  onApplyDescription,
  onApplyCategoryId,
  onApplyCondition,
  onApplyPrice,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [extraPrompt, setExtraPrompt] = useState("");
  const [loading, setLoading] = useState<AiAction | "vision" | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);
  const [visionResult, setVisionResult] = useState<VisionListingResult | null>(null);
  const [visionApplied, setVisionApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const busy = loading !== null;
  const canGenerate = title.trim().length >= 2 || extraPrompt.trim().length >= 4;
  const canOptimize = description.trim().length >= 10;
  const canEstimate = title.trim().length >= 2 || extraPrompt.trim().length >= 4;

  function applyVisionResult(data: VisionListingResult) {
    onApplyTitle(data.title);
    onApplyDescription(data.description);
    onApplyCategoryId(data.categoryId);
    onApplyCondition(data.condition);
    setVisionApplied(true);
  }

  async function runVision() {
    setError(null);
    if (images.length === 0) {
      const message = "先在上方「实物图片」上传至少一张照片，AI 才能识图写文案";
      setError(message);
      toast.error(message);
      return;
    }
    setLoading("vision");
    setVisionResult(null);
    setVisionApplied(false);
    setResult(null);
    setApplied(false);
    try {
      const response = await fetch("/api/ai/image-writer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "listing",
          imageUrls: images.slice(0, 4),
          title,
          description: "",
          categoryName,
          condition: CONDITION_LABEL[condition] ?? condition,
          priceYuan: toNumberOrNull(price),
          originalPriceYuan: toNumberOrNull(originalPrice),
          campusArea,
          extraPrompt,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "AI 识图暂时不可用，请稍后再试");
      const data = json.data as VisionListingResult;
      setVisionResult(data);
      toast.success("识图文案已生成，请对照原内容后选择要采用的字段");
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI 识图暂时不可用，请稍后再试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(null);
    }
  }

  async function run(action: AiAction) {
    setError(null);
    setVisionResult(null);
    setVisionApplied(false);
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
    <section className="relative overflow-hidden rounded-[1.75rem] border border-forest-900/10 bg-forest-950 p-5 text-paper shadow-[0_28px_64px_-34px_rgba(16,32,25,0.75)] sm:p-6">
      <div className="hero-mesh pointer-events-none absolute inset-[-22%] opacity-45" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime/75 to-transparent" aria-hidden />
      <div className="hero-float-slow pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime/25 blur-3xl" aria-hidden />
      <div className="hero-float-slower pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-[#8fe3d0]/25 blur-3xl" aria-hidden />
      <div className="hero-float pointer-events-none absolute right-1/3 top-1/2 h-28 w-28 rounded-full bg-[#ffb99f]/15 blur-2xl" aria-hidden />

      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,#effad0_0%,#d8f28b_48%,#9fe4cb_100%)] text-forest-950 shadow-[0_10px_24px_-12px_rgba(216,242,139,0.75)] ring-1 ring-white/30">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-paper">AI 发布小助手</h2>
              <p className="mt-0.5 text-[11px] text-paper/60">识图写作 · 写商品描述 · 优化文案 · 估算价格</p>
            </div>
          </div>
          </div>

        <p className="mt-3.5 text-xs leading-5 text-paper/70">
          上传实物图后可「识图生成文案」：视觉模型先看懂图片，语言模型再写成可直接发布的标题、描述、分类与成色建议。也可以补充信息后让 AI 单独写描述、润色文案或估价。
        </p>

        <div className="mt-4 rounded-2xl border border-lime/25 bg-lime/[0.08] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-lime">
                <ScanSearch className="h-3.5 w-3.5" /> 图片识图写作
              </p>
              <p className="mt-1 text-[11px] leading-5 text-paper/65">
                看实物图自动写出标题、描述、分类和成色建议，可选择填入表单。
              </p>
            </div>
            <button
              type="button"
              onClick={() => void runVision()}
              disabled={busy || images.length === 0}
              className="btn-shine inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[linear-gradient(120deg,#effad0_0%,#d8f28b_48%,#a9e6c9_100%)] px-4 text-xs font-semibold text-forest-950 shadow-[0_10px_24px_-12px_rgba(216,242,139,0.85)] transition duration-300 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading === "vision" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanSearch className="h-3.5 w-3.5" />}
              {loading === "vision" ? "正在看图写作…" : "识图生成文案"}
            </button>
          </div>
          {loading === "vision" ? (
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <div className="ai-progress-bar h-full w-2/5 rounded-full" />
            </div>
          ) : null}
          <p className="mt-2 text-[11px] leading-5 text-paper/50">
            {images.length === 0
              ? "先在上方「实物图片」上传至少一张照片，即可一键识图生成文案。"
              : `将识别前 ${Math.min(images.length, 4)} 张实物图片，约 10–35 秒完成（高峰期会自动重试）；生成后可分别采用标题、描述、分类与成色建议，请按实物核对。`}
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="ai-extra-prompt" className="text-[11px] font-medium text-paper/65">
            补充信息（选填，识图与文字生成都会参考）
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
            className="btn-shine inline-flex h-10 items-center gap-2 rounded-xl bg-[linear-gradient(120deg,#effad0_0%,#d8f28b_48%,#a9e6c9_100%)] px-4 text-xs font-semibold text-forest-950 shadow-[0_10px_24px_-12px_rgba(216,242,139,0.7)] transition duration-300 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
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

        {visionResult ? (
          <div className="mt-4 animate-fade-up rounded-2xl border border-forest-900/10 bg-[#fffdf8] p-4 text-ink shadow-[0_14px_36px_-24px_rgba(16,32,25,0.55)]" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-ink-muted">
                识图生成结果
              </p>
              <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[10px] font-medium text-forest-700">
                {visionResult.categoryName} · {CONDITION_LABEL[visionResult.condition] ?? visionResult.condition}
              </span>
            </div>
            <div className="mt-3 space-y-1 rounded-xl bg-cream p-3 text-xs leading-5">
              <strong>当前内容</strong>
              <p>{title || "未填写标题"} · {categoryName} · {CONDITION_LABEL[condition]}</p>
              <p className="max-h-32 overflow-auto whitespace-pre-wrap">{description || "未填写描述"}</p>
            </div>
            <p className="mt-2 text-sm font-bold leading-6 text-ink">{visionResult.title}</p>
            <p className="mt-1.5 max-h-44 overflow-y-auto whitespace-pre-wrap text-sm leading-6 text-ink-soft">
              {visionResult.description}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-forest-700">
              <button type="button" onClick={() => onApplyTitle(visionResult.title)}>仅用标题</button>
              <button type="button" onClick={() => onApplyDescription(visionResult.description)}>仅用描述</button>
              <button type="button" onClick={() => onApplyCategoryId(visionResult.categoryId)}>仅用分类</button>
              <button type="button" onClick={() => onApplyCondition(visionResult.condition)}>仅用成色</button>
            </div>
            {visionResult.conditionNote ? (
              <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-[11px] leading-5 text-ink-muted">
                成色提醒：{visionResult.conditionNote}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  applyVisionResult(visionResult);
                  toast.success("已填入表单，可继续修改");
                }}
                disabled={visionApplied || busy}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition",
                  visionApplied
                    ? "bg-forest-50 text-forest-700"
                    : "bg-forest-800 text-paper hover:bg-forest-700 disabled:opacity-60",
                )}
              >
                <Check className="h-3.5 w-3.5" />
                {visionApplied ? "已填入表单" : "采用以上四项"}
              </button>
              <button
                type="button"
                onClick={() => void runVision()}
                disabled={busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-forest-900/10 bg-white px-3.5 text-xs font-medium text-ink-soft transition hover:border-forest-500 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" /> 重新识图
              </button>
            </div>
            <p className="mt-2.5 text-[10px] text-ink-muted">
              AI 识图生成 · 分类、成色与描述请按实物核对。
            </p>
          </div>
        ) : null}

        {result ? (
          <div className="mt-4 animate-fade-up rounded-2xl border border-forest-900/10 bg-[#fffdf8] p-4 text-ink shadow-[0_14px_36px_-24px_rgba(16,32,25,0.55)]" aria-live="polite">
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
                  {description && description !== result.description && <span className="mb-3 block border-b pb-2 text-ink-muted">原描述 · {description}</span>}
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