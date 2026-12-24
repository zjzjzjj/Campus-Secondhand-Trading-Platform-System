"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ImagePlus, Loader2, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import {
  CAMPUS_AREAS,
  MAX_POST_CONTENT,
  MAX_POST_IMAGES,
  MAX_POST_TITLE,
  POST_CATEGORIES,
  POST_CATEGORY_LABEL,
  formatPrice,
  type PostCategory,
} from "@campus/shared";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CommunityCategoryIcon, categoryToneClass } from "./category-icon";
import { PostAiWriter } from "./post-ai-writer";

export type PostFormImage = { url: string; width: number; height: number };

export type PostFormListing = {
  id: string;
  title: string;
  priceCents: number;
  imageUrl: string | null;
};

export type PostFormInitial = {
  id: string;
  title: string;
  content: string;
  category: PostCategory;
  campusArea: string;
  listingId: string | null;
  images: PostFormImage[];
};

export function PostForm({
  mode,
  initial,
  listings,
  prefill,
  author,
}: {
  mode: "create" | "edit";
  initial?: PostFormInitial;
  listings: PostFormListing[];
  prefill?: { title?: string; listingId?: string; imageUrl?: string | null };
  author: { name: string; avatarUrl: string | null };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(initial?.title ?? prefill?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [category, setCategory] = useState<PostCategory>(
    initial?.category ?? (prefill?.listingId ? "market" : "study"),
  );
  const [campusArea, setCampusArea] = useState(initial?.campusArea ?? CAMPUS_AREAS[0]);
  const [listingId, setListingId] = useState(initial?.listingId ?? prefill?.listingId ?? "");
  const [images, setImages] = useState<PostFormImage[]>(
    initial?.images ??
      (prefill?.imageUrl ? [{ url: prefill.imageUrl, width: 1200, height: 900 }] : []),
  );
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedListing = listings.find((item) => item.id === listingId);
  const cover = images[0];

  async function onFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || uploading) return;
    const slots = MAX_POST_IMAGES - images.length;
    if (slots <= 0) {
      toast.error(`最多上传 ${MAX_POST_IMAGES} 张图片`);
      return;
    }
    const files = Array.from(fileList).slice(0, slots);
    if (fileList.length > slots) toast.message(`最多再上传 ${slots} 张，已为你选取前 ${slots} 张`);
    setUploading(true);
    setError(null);
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          throw new Error("仅支持 JPG、PNG、WebP 图片");
        }
        if (file.size > 6 * 1024 * 1024) throw new Error("单张图片不能超过 6MB");
        let width = 1200;
        let height = 1600;
        try {
          const bitmap = await createImageBitmap(file);
          width = bitmap.width;
          height = bitmap.height;
          bitmap.close();
        } catch {
          // 无法读取宽高时使用默认竖图比例
        }
        if (width < 1 || height < 1) {
          width = 1200;
          height = 1600;
        }
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/upload", { method: "POST", body: form });
        const json = await response.json().catch(() => ({}));
        if (response.status === 401) {
          router.push(`/login?next=${encodeURIComponent(pathname)}`);
          return;
        }
        if (!response.ok || !json.ok) throw new Error(json.error ?? "图片上传失败");
        setImages((current) => {
          if (current.length >= MAX_POST_IMAGES) return current;
          return [...current, { url: json.data.url as string, width, height }];
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "图片上传失败，请重试");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function removeImage(url: string) {
    setImages((current) => current.filter((image) => image.url !== url));
  }

  function makeCover(url: string) {
    setImages((current) => {
      const target = current.find((image) => image.url === url);
      if (!target) return current;
      return [target, ...current.filter((image) => image.url !== url)];
    });
  }

  function selectCategory(next: PostCategory) {
    setCategory(next);
    if (next !== "market") setListingId("");
  }

  function selectListing(value: string) {
    setListingId(value);
    const found = listings.find((item) => item.id === value);
    if (found && !title.trim()) {
      setTitle(found.title.slice(0, MAX_POST_TITLE));
    }
  }

  function applyAiResult(data: { title: string; content: string; category: PostCategory }) {
    setTitle(data.title.slice(0, MAX_POST_TITLE));
    setContent(data.content.slice(0, MAX_POST_CONTENT));
    setCategory(data.category);
    if (data.category !== "market") setListingId("");
    setError(null);
  }

  function validate() {
    if (title.trim().length < 2) return "标题至少 2 个字";
    if (title.trim().length > MAX_POST_TITLE) return `标题最多 ${MAX_POST_TITLE} 个字`;
    if (images.length === 0) return "至少上传一张图片";
    if (content.trim().length < 10) return "正文至少写 10 个字，和大家多分享一点";
    if (content.trim().length > MAX_POST_CONTENT) return `正文最多 ${MAX_POST_CONTENT} 个字`;
    if (!campusArea) return "请选择校区区域";
    return null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = validate();
    if (message) {
      setError(message);
      toast.error(message);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        category,
        campusArea,
        listingId: category === "market" ? listingId || null : null,
        images: images.map((image) => ({ url: image.url, width: image.width, height: image.height })),
      };
      const response = await fetch(
        mode === "edit" && initial ? `/api/community/posts/${initial.id}` : "/api/community/posts",
        {
          method: mode === "edit" ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "发布失败，请稍后再试");
      toast.success(mode === "edit" ? "笔记已更新" : "笔记发布成功");
      router.push(`/community/${json.data.id}`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "发布失败，请稍后再试";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        {error ? (
          <div className="rounded-2xl border border-coral/30 bg-coral-soft px-4 py-3 text-sm text-[#a13820]">{error}</div>
        ) : null}

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">笔记标题</h2>
              <p className="mt-1 text-xs text-ink-muted">一句话说清这篇笔记的看点，2–30 个字。</p>
            </div>
            <span className="shrink-0 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-700">
              {title.length}/{MAX_POST_TITLE}
            </span>
          </div>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：期末周图书馆生存指南｜三层靠窗位最舒服"
            maxLength={MAX_POST_TITLE}
            aria-label="笔记标题"
            className="mt-4 h-12 text-[15px] font-medium"
          />
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">添加图片</h2>
              <p className="mt-1 text-xs text-ink-muted">第一张会作为封面，最多 {MAX_POST_IMAGES} 张，上传后自动压缩为 WebP。</p>
            </div>
            <span className="shrink-0 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-700">
              {images.length}/{MAX_POST_IMAGES}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {images.map((image, index) => (
              <div key={image.url} className="group relative aspect-square overflow-hidden rounded-2xl border border-forest-900/10 bg-forest-50">
                <img src={image.url} alt={`已上传图片 ${index + 1}`} className="h-full w-full object-cover" />
                {index === 0 ? (
                  <span className="absolute left-2 top-2 rounded-full bg-forest-900/85 px-2 py-0.5 text-[10px] font-medium text-white">封面</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeCover(image.url)}
                    className="absolute bottom-2 left-2 rounded-full bg-forest-950/70 px-2 py-1 text-[10px] font-medium text-white backdrop-blur transition hover:bg-forest-950"
                  >
                    设为封面
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(image.url)}
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-forest-950/70 text-white backdrop-blur transition hover:bg-coral"
                  aria-label="移除图片"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {images.length < MAX_POST_IMAGES ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-forest-700/20 bg-forest-50/50 text-ink-muted transition hover:border-forest-500 hover:bg-forest-50 hover:text-forest-800 disabled:opacity-60"
              >
                {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
                <span className="text-[11px] font-medium">{uploading ? "上传中…" : "添加图片"}</span>
              </button>
            ) : null}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(event) => void onFilesSelected(event.target.files)}
          />
          <p className="mt-4 rounded-xl bg-cream px-3.5 py-2.5 text-[11px] leading-5 text-ink-muted">
            推荐使用自己拍摄的竖图或 4:3 实拍图，清晰、不裁剪主体；请勿上传网图或包含他人隐私的截图。
          </p>
        </section>

        <PostAiWriter
          images={images}
          title={title}
          content={content}
          campusArea={campusArea}
          onApply={applyAiResult}
        />

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">正文内容</h2>
              <p className="mt-1 text-xs text-ink-muted">真实、具体、有细节的分享更容易被收藏，至少 10 个字。</p>
            </div>
            <span className="shrink-0 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-700">
              {content.length}/{MAX_POST_CONTENT}
            </span>
          </div>
          <Textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder={"分享你的经验、故事或好物，可以分段写：\n\n1. 起因和背景\n2. 具体做法或使用感受\n3. 想问问同学的问题"}
            maxLength={MAX_POST_CONTENT}
            rows={10}
            aria-label="笔记正文"
            className="mt-4 min-h-[220px] resize-y text-[15px] leading-7"
          />
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-ink">分类与发布设置</h2>

          <div className="mt-4">
            <p className="mb-2 text-xs font-medium text-ink-soft">选择主题 <span className="text-coral">*</span></p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {POST_CATEGORIES.map((item) => {
                const active = category === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => selectCategory(item.value)}
                    aria-pressed={active}
                    className={cn(
                      "flex items-start gap-2.5 rounded-2xl border p-3 text-left transition",
                      active
                        ? "border-forest-700 bg-forest-800 text-paper shadow-sm"
                        : "border-forest-900/10 bg-paper hover:border-forest-500/30 hover:bg-forest-50/50",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl",
                        active ? "bg-white/10 text-lime" : categoryToneClass(item.value),
                      )}
                    >
                      <CommunityCategoryIcon category={item.value} />
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block text-sm font-semibold", active ? "text-white" : "text-ink")}>{item.label}</span>
                      <span className={cn("mt-0.5 block text-[10px] leading-4", active ? "text-forest-50/70" : "text-ink-muted")}>
                        {item.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="所在校区" required>
              <Select value={campusArea} onChange={(event) => setCampusArea(event.target.value)}>
                {CAMPUS_AREAS.map((area) => (
                  <option key={area} value={area}>{area}</option>
                ))}
              </Select>
            </Field>

            {category === "market" ? (
              <Field label="关联我的在售闲置" hint={selectedListing ? "笔记卡片会显示价格，读者可直接跳转商品详情" : "选填，只列出你当前在售的闲置"}>
                <Select value={listingId} onChange={(event) => selectListing(event.target.value)}>
                  <option value="">不关联闲置</option>
                  {listings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}（{formatPrice(item.priceCents)}）
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>

          {category === "market" ? (
            <div className="mt-3 rounded-2xl bg-cream px-3.5 py-3 text-xs leading-5 text-ink-muted">
              {listings.length === 0 ? (
                <>
                  你还没有在售的闲置。可以先去{" "}
                  <Link href="/sell" className="font-medium text-forest-700 underline underline-offset-4">发布一件闲置</Link>
                  ，再回来关联到笔记里。
                </>
              ) : selectedListing ? (
                <span>
                  已关联：「{selectedListing.title}」{formatPrice(selectedListing.priceCents)}，发布后读者可以从笔记直接进入商品详情。
                </span>
              ) : (
                "关联一件在售闲置后，笔记图片下方会显示价格标签，喜欢内容的同学也能顺便看看你的闲置。"
              )}
            </div>
          ) : null}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-paper/80 px-4 py-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-forest-600" />
            发布即表示你承诺内容真实，并遵守校园社区规范。
          </span>
          <div className="flex items-center gap-2">
            <ButtonLink href={mode === "edit" && initial ? `/community/${initial.id}` : "/community"} variant="ghost" size="md">
              取消
            </ButtonLink>
            <Button type="submit" variant="primary" size="md" loading={loading} disabled={uploading}>
              {loading ? null : <Send className="h-4 w-4" />}
              {mode === "edit" ? "保存修改" : "发布笔记"}
            </Button>
          </div>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">实时预览</h2>
            <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-medium text-forest-700">同学看到的样子</span>
          </div>
          <div className="mt-3 overflow-hidden rounded-2xl border border-forest-900/10 bg-paper shadow-sm">
            <div className="relative w-full overflow-hidden bg-forest-50" style={{ aspectRatio: cover ? `${cover.width} / ${cover.height}` : "3 / 4" }}>
              {cover ? (
                <img src={cover.url} alt="封面预览" className="h-full w-full object-cover" />
              ) : (
                <div className="paper-grid grid h-full w-full place-items-center text-xs text-ink-muted">封面预览</div>
              )}
              <span className={cn("absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold", categoryToneClass(category))}>
                <CommunityCategoryIcon category={category} className="h-3 w-3" />
                {POST_CATEGORY_LABEL[category]}
              </span>
              {selectedListing ? (
                <span className="absolute bottom-2.5 left-2.5 rounded-full bg-forest-950/80 px-2.5 py-1 text-[11px] font-semibold text-lime">
                  {formatPrice(selectedListing.priceCents)}
                </span>
              ) : null}
            </div>
            <div className="p-3.5">
              <p className="line-clamp-2 text-sm font-semibold leading-[1.55] text-ink">
                {title.trim() || "你的标题会显示在这里"}
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
                <Avatar name={author.name} src={author.avatarUrl} size="xs" className="h-5 w-5 text-[9px]" />
                <span className="font-medium text-ink-soft">{author.name}</span>
                <span className="ml-auto">{campusArea}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-forest-900/10 bg-lime-soft/70 p-4">
          <h2 className="font-display text-sm font-bold text-forest-950">发布小贴士</h2>
          <ul className="mt-2.5 space-y-1.5 text-[11px] leading-5 text-forest-900/75">
            <li>· 首图尽量选构图完整、光线明亮的实物或现场照片。</li>
            <li>· 标题带一个具体场景或数字，更容易被点开。</li>
            <li>· 正文分段写清楚做法、感受和结果，比一句感慨更有用。</li>
            <li>· 发布闲置时关联自己的在售商品，内容种草和成交可以连在一起。</li>
          </ul>
        </div>
      </aside>
    </form>
  );
}