"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Loader2, RefreshCw, ScanSearch, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { POST_CATEGORY_LABEL, type PostCategory } from "@campus/shared";
import { cn } from "@/lib/utils";
import { CommunityCategoryIcon, categoryToneClass } from "./category-icon";

type PostAiImage = { url: string; width: number; height: number };

type PostVisionResult = {
  mode: "post";
  title: string;
  content: string;
  category: PostCategory;
  categoryLabel?: string;
  topics?: string[];
  visionModel: string;
  textModel: string;
  visionFallbackUsed?: boolean;
};

export function PostAiWriter({
  images,
  title,
  content,
  campusArea,
  onApply,
}: {
  images: PostAiImage[];
  title: string;
  content: string;
  campusArea: string;
  onApply: (data: { title: string; content: string; category: PostCategory }) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [extraPrompt, setExtraPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PostVisionResult | null>(null);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function apply(data: PostVisionResult) {
    onApply({ title: data.title, content: data.content, category: data.category });
    setApplied(true);
  }

  async function generate() {
    setError(null);
    if (images.length === 0) {
      const message = "先在上方「添加图片」上传至少一张校园生活或闲置照片";
      setError(message);
      toast.error(message);
      return;
    }
    setLoading(true);
    setResult(null);
    setApplied(false);
    try {
      const response = await fetch("/api/ai/image-writer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "post",
          imageUrls: images.slice(0, 4).map((image) => image.url),
          title,
          description: "",
          campusArea,
          extraPrompt,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "AI 写笔记暂时不可用，请稍后再试");
      const data = json.data as PostVisionResult;
      setResult(data);
      const hasExisting = title.trim().length > 0 || content.trim().length > 0;
      if (!hasExisting) {
        apply(data);
        toast.success("已根据图片生成标题、分类和正文");
      } else {
        toast.success("笔记内容已生成，可在下方预览并采用");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI 写笔记暂时不可用，请稍后再试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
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
              <h2 className="font-display text-base font-bold text-paper">AI 识图写笔记</h2>
              <p className="mt-0.5 text-[11px] text-paper/60">看图写标题 · 推荐分类 · 生成优质正文</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-medium tracking-wide text-paper/80">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden />
            GLM-4.6V-Flash × GLM-4.7-Flash
          </span>
        </div>

        <p className="mt-3.5 text-xs leading-5 text-paper/70">
          上传分享图片后，视觉模型先看懂画面细节，语言模型再按校园圈风格生成有画面感、有信息量的标题、分类与分段正文；可补充想分享的主题，生成后自动填入表单，也可继续修改。
        </p>

        <div className="mt-4">
          <label htmlFor="post-ai-prompt" className="text-[11px] font-medium text-paper/65">
            分享主题 / 补充信息（选填）
          </label>
          <input
            id="post-ai-prompt"
            type="text"
            value={extraPrompt}
            onChange={(event) => setExtraPrompt(event.target.value)}
            maxLength={200}
            placeholder="例如：期末周图书馆自习攻略，想分享靠窗座位和复习方法"
            disabled={loading}
            className="mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-white/10 px-3.5 text-sm text-paper placeholder:text-paper/40 outline-none transition focus:border-lime/60 focus:bg-white/15 disabled:opacity-60"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void generate()}
            disabled={loading || images.length === 0}
            className="btn-shine inline-flex h-10 items-center gap-2 rounded-xl bg-[linear-gradient(120deg,#effad0_0%,#d8f28b_48%,#a9e6c9_100%)] px-4 text-xs font-semibold text-forest-950 shadow-[0_10px_24px_-12px_rgba(216,242,139,0.85)] transition duration-300 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanSearch className="h-3.5 w-3.5" />}
            {loading ? "正在看图写笔记…" : "识图生成优质笔记"}
          </button>
          <p className="text-[11px] leading-5 text-paper/50">
            {images.length === 0
              ? "先在上方上传至少一张图片，即可一键生成笔记。"
              : loading
                ? "AI 正在识别画面并组织内容，大约需要 10–35 秒，高峰期会自动重试，请稍候…"
                : `将识别前 ${Math.min(images.length, 4)} 张图片；生成结果会自动填入标题、分类和正文。`}
          </p>
        </div>

        {loading ? (
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="ai-progress-bar h-full w-2/5 rounded-full" />
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-3 rounded-xl border border-coral/30 bg-coral/15 px-3.5 py-2.5 text-xs leading-5 text-[#ffd9cf]">
            {error}
          </p>
        ) : null}

        {result ? (
          <div className="mt-4 animate-fade-up rounded-2xl border border-forest-900/10 bg-[#fffdf8] p-4 text-ink shadow-[0_14px_36px_-24px_rgba(16,32,25,0.55)]" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-ink-muted">
                {result.visionFallbackUsed ? "AI 生成结果（已自动匹配可用视觉模型）" : "AI 生成结果"}
              </p>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold", categoryToneClass(result.category))}>
                <CommunityCategoryIcon category={result.category} className="h-3 w-3" />
                {POST_CATEGORY_LABEL[result.category] ?? result.categoryLabel ?? result.category}
              </span>
            </div>
            <p className="mt-2 text-sm font-bold leading-6 text-ink">{result.title}</p>
            <p className="mt-1.5 max-h-56 overflow-y-auto whitespace-pre-wrap text-sm leading-6 text-ink-soft">
              {result.content}
            </p>
            {result.topics && result.topics.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {result.topics.map((topic) => (
                  <span key={topic} className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[10px] font-medium text-forest-700">
                    #{topic}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  apply(result);
                  toast.success("已填入标题、分类和正文，可继续修改");
                }}
                disabled={applied || loading}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition",
                  applied
                    ? "bg-forest-50 text-forest-700"
                    : "bg-forest-800 text-paper hover:bg-forest-700 disabled:opacity-60",
                )}
              >
                <Check className="h-3.5 w-3.5" />
                {applied ? "已填入表单" : "采用生成内容"}
              </button>
              <button
                type="button"
                onClick={() => void generate()}
                disabled={loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-forest-900/10 bg-white px-3.5 text-xs font-medium text-ink-soft transition hover:border-forest-500 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" /> 重新生成
              </button>
            </div>
            <p className="mt-2.5 text-[10px] text-ink-muted">
              视觉 {result.visionModel}（{result.visionFallbackUsed ? "高峰回退" : "默认"}）· 文案 {result.textModel}；发布前请核对图片与文字是否一致。
            </p>
          </div>
        ) : null}

        <p className="mt-3 flex items-center gap-1.5 text-[10px] leading-4 text-paper/50">
          <Sparkles className="h-3 w-3 shrink-0" />
          AI 生成内容仅作参考，发布前请核对图片细节与文字描述，确保真实。
        </p>
      </div>
    </section>
  );
}