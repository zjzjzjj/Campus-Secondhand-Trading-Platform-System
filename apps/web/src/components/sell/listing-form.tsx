"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  CAMPUS_AREAS,
  CONDITION_LABEL,
  LISTING_CONDITIONS,
  MAX_LISTING_IMAGES,
  MEETUP_SPOTS,
} from "@campus/shared";
import type { Category } from "@campus/db";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ConditionBadge } from "@/components/ui/badge";
import { cn, yuan } from "@/lib/utils";
import { AiListingAssistant } from "./ai-assistant";

type InitialListing = {
  id: string;
  title: string;
  description: string;
  categoryId: number;
  priceCents: number;
  originalPriceCents: number | null;
  condition: "new" | "like_new" | "good" | "fair";
  campusArea: string;
  meetupSpot: string;
  isNegotiable: boolean;
  status: "draft" | "active" | "removed" | "reserved" | "sold";
  images: string[];
};

export function ListingForm({
  categories,
  initial,
}: {
  categories: Category[];
  initial?: InitialListing;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(initial);
  const topCategories = useMemo(() => categories.filter((category) => category.parentId === null), [categories]);
  const subCategories = useMemo(() => categories.filter((category) => category.parentId !== null), [categories]);
  const initialLeaf = initial ? categories.find((category) => category.id === initial.categoryId) : undefined;
  const defaultTop = topCategories[0];
  const defaultSub = subCategories.find((category) => category.parentId === defaultTop?.id) ?? subCategories[0];
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [topCategoryId, setTopCategoryId] = useState<number>(initialLeaf?.parentId ?? defaultTop?.id ?? 1);
  const [categoryId, setCategoryId] = useState<number>(initialLeaf?.id ?? defaultSub?.id ?? 1);
  const [price, setPrice] = useState(initial ? String(initial.priceCents / 100) : "");
  const [originalPrice, setOriginalPrice] = useState(
    initial?.originalPriceCents ? String(initial.originalPriceCents / 100) : "",
  );
  const [condition, setCondition] = useState(initial?.condition ?? "like_new");
  const [campusArea, setCampusArea] = useState(initial?.campusArea ?? CAMPUS_AREAS[0]);
  const [meetupSpot, setMeetupSpot] = useState(initial?.meetupSpot ?? "图书馆一楼大厅");
  const [negotiable, setNegotiable] = useState(initial?.isNegotiable ?? true);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState<"publish" | "draft" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const availableSubs = useMemo(
    () => subCategories.filter((category) => category.parentId === topCategoryId),
    [subCategories, topCategoryId],
  );
  const selectedCategory = useMemo(
    () => categories.find((category) => category.id === Number(categoryId)),
    [categories, categoryId],
  );
  const previewPrice = Number(price) > 0 ? yuan(Math.round(Number(price) * 100)) : "¥ --";

  function selectTopCategory(nextTopId: number) {
    setTopCategoryId(nextTopId);
    const firstSub = subCategories.find((category) => category.parentId === nextTopId);
    if (firstSub) setCategoryId(firstSub.id);
  }

  function applyCategoryId(nextCategoryId: number) {
    const matched = categories.find((category) => category.id === nextCategoryId);
    if (!matched) return;
    setCategoryId(matched.id);
    if (matched.parentId) setTopCategoryId(matched.parentId);
  }

  async function onFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = MAX_LISTING_IMAGES - images.length;
    if (remaining <= 0) {
      toast.error(`最多上传 ${MAX_LISTING_IMAGES} 张图片`);
      return;
    }
    const selected = Array.from(files).slice(0, remaining);
    setUploading(true);
    try {
      for (const file of selected) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          toast.error(`${file.name} 格式不支持，请上传 JPG、PNG 或 WebP`);
          continue;
        }
        if (file.size > 6 * 1024 * 1024) {
          toast.error(`${file.name} 超过 6MB，请压缩后再上传`);
          continue;
        }
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/upload", { method: "POST", body: form });
        const json = await response.json().catch(() => ({}));
        if (!response.ok || !json.ok) {
          toast.error(json.error ?? "图片上传失败");
          continue;
        }
        setImages((current) =>
          current.length >= MAX_LISTING_IMAGES ? current : [...current, json.data.url],
        );
      }
    } catch {
      toast.error("图片上传失败，请检查网络后重试");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function removeImage(url: string) {
    setImages((current) => current.filter((item) => item !== url));
  }

  function makePayload(status: "draft" | "active") {
    return {
      title,
      description,
      categoryId: Number(categoryId),
      priceYuan: Number(price),
      originalPriceYuan: originalPrice === "" ? null : Number(originalPrice),
      condition,
      campusArea,
      meetupSpot,
      isNegotiable: negotiable,
      imageUrls: images,
      status,
    };
  }

  async function submit(status: "draft" | "active") {
    setError(null);
    if (images.length === 0) {
      setError("至少上传一张实物图片，让同学更了解你的闲置");
      return;
    }
    if (!title.trim() || title.trim().length < 4) {
      setError("标题至少需要 4 个字");
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setError("描述至少需要 10 个字，可以写写成色、配件和出物原因");
      return;
    }
    if (price === "" || Number.isNaN(Number(price)) || Number(price) < 0) {
      setError("请输入正确的价格");
      return;
    }
    if (subCategories.length > 0 && (!selectedCategory || selectedCategory.parentId === null)) {
      setError("请选择具体的子分类，例如「数码电子 / 手机」");
      return;
    }
    setLoading(status === "active" ? "publish" : "draft");
    try {
      const payload = makePayload(status);
      const response = await fetch(isEdit ? `/api/listings/${initial!.id}` : "/api/listings", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "保存失败，请重试");
      const listingId = isEdit ? initial!.id : json.data.id;
      if (status === "draft") {
        toast.success("草稿已保存，可以随时回来继续编辑");
        router.push("/me/listings");
      } else {
        toast.success(isEdit ? "修改已保存" : "闲置发布成功");
        router.push(`/listings/${listingId}`);
      }
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "保存失败，请重试";
      setError(message);
      toast.error(message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setLoading(null);
    }
  }

  const primaryLabel =
    initial?.status === "removed" ? "重新上架" : initial?.status === "draft" ? "发布闲置" : isEdit ? "保存修改" : "发布闲置";
  const showDraft = !isEdit || initial?.status === "draft";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        {error ? (
          <div className="rounded-2xl border border-coral/30 bg-coral-soft px-4 py-3 text-sm text-[#a13820]">
            {error}
          </div>
        ) : null}

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">闲置标题</h2>
              <p className="mt-1 text-xs text-ink-muted">写清品牌、型号和关键卖点，4–60 个字，让同学一眼知道你在卖什么。</p>
            </div>
            <span className="shrink-0 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-700">
              {title.length}/60
            </span>
          </div>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：iPad Air 5 64G 蓝色 带原装笔"
            maxLength={60}
            aria-label="闲置标题"
            className="mt-4 h-12 text-[15px] font-medium"
          />
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-ink">实物图片</h2>
              <p className="mt-1 text-xs text-ink-muted">第一张按 4 ∶ 3 居中裁切作为封面，最多 {MAX_LISTING_IMAGES} 张，上传后自动压缩为 WebP。</p>
            </div>
            <span className="shrink-0 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-700">
              {images.length}/{MAX_LISTING_IMAGES}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {images.map((url, index) => (
              <div key={url} className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-forest-900/10 bg-forest-50">
                <img src={url} alt={`已上传图片 ${index + 1}`} className="h-full w-full object-cover" />
                {index === 0 ? (
                  <span className="absolute left-2 top-2 rounded-full bg-forest-900/85 px-2 py-0.5 text-[10px] font-medium text-white">封面</span>
                ) : null}
                <button
                  type="button"
                  onClick={() => removeImage(url)}
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-forest-950/70 text-white opacity-100 backdrop-blur transition hover:bg-coral sm:opacity-0 sm:group-hover:opacity-100"
                  aria-label="移除图片"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {images.length < MAX_LISTING_IMAGES ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-forest-700/20 bg-forest-50/50 text-ink-muted transition hover:border-forest-500 hover:bg-forest-50 hover:text-forest-800 disabled:opacity-60"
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
            onChange={(event) => onFilesSelected(event.target.files)}
          />
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-cream px-3.5 py-2.5 text-[11px] leading-5 text-ink-muted">
            <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            建议在自然光下拍清楚正面、背面、瑕疵和配件。请使用自己拍摄的实物图，不要使用网图。
          </div>
        </section>

        <AiListingAssistant
          title={title}
          description={description}
          categoryName={selectedCategory?.name ?? ""}
          condition={condition}
          price={price}
          originalPrice={originalPrice}
          campusArea={campusArea}
          images={images}
          onApplyTitle={setTitle}
          onApplyDescription={setDescription}
          onApplyCategoryId={applyCategoryId}
          onApplyCondition={setCondition}
          onApplyPrice={setPrice}
        />

        <section className="surface p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-ink">价格与描述</h2>
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="大类" required>
                <Select value={topCategoryId} onChange={(event) => selectTopCategory(Number(event.target.value))}>
                  {topCategories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="子分类" required>
                <Select
                  value={categoryId}
                  onChange={(event) => setCategoryId(Number(event.target.value))}
                  aria-label="子分类"
                >
                  {availableSubs.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="校区区域" required>
                <Select value={campusArea} onChange={(event) => setCampusArea(event.target.value)}>
                  {CAMPUS_AREAS.map((area) => (
                    <option key={area} value={area}>{area}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="售价（元）" required>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-base font-bold text-forest-700">¥</span>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    placeholder="0.00"
                    className="pl-8 font-display text-base font-bold"
                  />
                </div>
              </Field>
              <Field label="原价（元）" hint="选填，填写后会展示划线价对比">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={originalPrice}
                  onChange={(event) => setOriginalPrice(event.target.value)}
                  placeholder="购买时的价格"
                />
              </Field>
            </div>

            <Field label="成色" required>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {LISTING_CONDITIONS.map((item) => {
                  const active = condition === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setCondition(item.value)}
                      className={cn(
                        "relative rounded-xl border p-3 text-left transition",
                        active
                          ? "border-forest-700 bg-forest-50 shadow-sm"
                          : "border-forest-900/10 bg-white hover:border-forest-500",
                      )}
                    >
                      <span className="block text-sm font-semibold text-ink">{item.label}</span>
                      <span className="mt-0.5 block text-[10px] leading-4 text-ink-muted">{item.hint}</span>
                      {active ? (
                        <span className="absolute right-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-forest-700 text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="详细描述" required hint="写清使用时长、瑕疵、配件和出物原因，至少 10 个字">
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="例如：自用一年多，平时主要记笔记，屏幕无划痕。配原装充电器和保护壳，毕业换设备所以出掉，可当面验机。"
                maxLength={2000}
                className="min-h-36"
              />
              <span className="mt-1 block text-right text-[10px] text-ink-muted">{description.length}/2000</span>
            </Field>
          </div>
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-ink">面交安排</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="推荐面交地点" required hint="优先选择图书馆、食堂等公共区域">
              <Input
                value={meetupSpot}
                onChange={(event) => setMeetupSpot(event.target.value)}
                placeholder="例如：图书馆一楼大厅"
                maxLength={80}
              />
            </Field>
            <div>
              <span className="label-base">快捷选择</span>
              <div className="flex flex-wrap gap-1.5">
                {MEETUP_SPOTS.map((spot) => (
                  <button
                    key={spot}
                    type="button"
                    onClick={() => setMeetupSpot(spot)}
                    className={cn(
                      "rounded-full border px-2.5 py-1.5 text-[11px] transition",
                      meetupSpot === spot
                        ? "border-forest-800 bg-forest-800 text-paper"
                        : "border-forest-900/10 bg-white text-ink-soft hover:border-forest-500",
                    )}
                  >
                    {spot}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-forest-900/10 bg-forest-50/50 p-3.5">
            <input
              type="checkbox"
              checked={negotiable}
              onChange={(event) => setNegotiable(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-forest-700"
            />
            <span>
              <span className="block text-sm font-medium text-ink">接受礼貌小刀</span>
              <span className="mt-0.5 block text-xs text-ink-muted">勾选后商品页会显示“可小刀”，最终价格仍由你决定。</span>
            </span>
          </label>
        </section>

        <div className="sticky bottom-20 z-20 flex flex-col-reverse gap-2 rounded-2xl border border-forest-900/10 bg-paper/95 p-3 shadow-lift backdrop-blur sm:flex-row sm:items-center sm:justify-between md:bottom-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <ShieldCheck className="h-4 w-4 text-forest-600" />
            发布即表示你承诺描述真实，并遵守校园集市规范。
          </div>
          <div className="flex gap-2">
            {showDraft ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                loading={loading === "draft"}
                disabled={Boolean(loading) || uploading}
                onClick={() => submit("draft")}
                className="flex-1 sm:flex-none"
              >
                <Save className="h-4 w-4" /> 存为草稿
              </Button>
            ) : null}
            <Button
              type="button"
              variant="lime"
              size="lg"
              loading={loading === "publish"}
              disabled={Boolean(loading) || uploading}
              onClick={() => submit("active")}
              className="flex-1 sm:flex-none"
            >
              <Send className="h-4 w-4" /> {primaryLabel}
            </Button>
          </div>
        </div>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-4">
          <div className="rounded-3xl border border-forest-900/10 bg-paper p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-forest-600">实时预览</span>
              <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] text-ink-muted">同学看到的样子</span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-forest-900/10 bg-white">
              <div className="relative aspect-[4/3] bg-forest-50">
                {images[0] ? (
                  <img src={images[0]} alt="封面预览" className="h-full w-full object-cover" />
                ) : (
                  <div className="paper-grid grid h-full place-items-center text-xs text-ink-muted">封面图预览</div>
                )}
                <span className="absolute left-3 top-3">
                  <ConditionBadge condition={condition} />
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between text-[11px] text-ink-muted">
                  <span className="rounded-full bg-forest-50 px-2 py-0.5 font-medium text-forest-700">
                    {selectedCategory?.name ?? "分类"}
                  </span>
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{campusArea}</span>
                </div>
                <h3 className="mt-2.5 line-clamp-2 min-h-[2.75rem] text-[15px] font-semibold leading-[1.45] text-ink">
                  {title.trim() || "你的闲置标题会显示在这里"}
                </h3>
                <div className="mt-3 flex items-end justify-between">
                  <span className="font-display text-2xl font-extrabold text-forest-900">{previewPrice}</span>
                  {originalPrice && Number(originalPrice) > Number(price) ? (
                    <span className="text-[11px] text-ink-muted line-through">¥{originalPrice}</span>
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] text-ink-muted">面交参考：{meetupSpot || "待填写"}</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-forest-900/10 bg-lime-soft/70 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-forest-900">
              <Sparkles className="h-4 w-4" /> 发布小技巧
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-forest-900/75">
              <li>· 标题写清「品牌 + 型号 + 关键成色」，更容易被搜到。</li>
              <li>· 如实说明瑕疵，比一味写“全新”更容易成交。</li>
              <li>· 价格可以参考同款闲鱼的成交价，再低一点更受欢迎。</li>
              <li>· 第一张图选光线明亮、主体完整的照片。</li>
            </ul>
          </div>

          <div className="flex items-center justify-center gap-2 text-[11px] text-ink-muted">
            <Trash2 className="h-3 w-3" /> 草稿只有自己可见，不会出现在搜索结果中
          </div>
        </div>
      </aside>
    </div>
  );
}