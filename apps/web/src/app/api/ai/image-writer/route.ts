import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { asc, eq } from "drizzle-orm";
import { categories, getDb } from "@campus/db";
import { POST_CATEGORY_LABEL, aiImageWriterSchema, type PostCategory } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { readStoredFile } from "@/lib/storage";
import {
  ZhipuCallError,
  callVisionWithFallback,
  callZhipuModel,
  extractZhipuJson,
  type ZhipuContentPart,
} from "@/lib/zhipu";

type ListingCondition = "new" | "like_new" | "good" | "fair";
type CategoryOption = { id: number; name: string; slug: string; label: string };
type VisionResult = { content: string; model: string; fallbackUsed: boolean };

const LISTING_VISION_PROMPT = `请仔细观察这些二手商品实拍图，只记录从图片中能够确认的事实，禁止猜测不可见的参数、价格、购买渠道或使用历史。只输出一个 JSON 对象，不要输出 JSON 以外的内容：
{
  "item": "主要物品名称，如 iPad、机械键盘、台灯、教材",
  "brandModel": "图片中清晰可辨的品牌或型号，看不清就写空字符串",
  "appearance": ["颜色、材质、外形等可见特征"],
  "visibleAccessories": ["画面中能看到的配件或包装，没有就写空数组"],
  "condition": "new | like_new | good | fair 四选一，仅作保守建议，拿不准写 good",
  "conditionNote": "可见磨损、划痕或说明未发现明显瑕疵，不超过 40 字",
  "usageHints": "从画面推测的用途或适合人群，一句话"
}`;

const LISTING_WRITER_PROMPT = `你是“青禾集市”校园二手交易平台的文案助手，擅长把图片中的真实物品写成可信、干净的闲置文案。
写作规则：
1. 只使用视觉识别事实与用户补充信息；不得编造版本、内存、电池健康、购买渠道、保修、使用时长、原价、配件等未提供信息。
2. 不把“看起来较新”写成“几乎全新”，不写“无划痕”“无磨损”“没有磕碰”“功能完好”等无法仅凭图片确认的绝对保证；只描述图片中可见的外观，未确认的细节用“图片中未见明显瑕疵，具体成色以实物为准，可当面验货”等中性表达。
3. 语气真诚自然，像真实学生写闲置描述，不使用“全网最低”“绝对正品”“100%”等夸张话术，不出现站外平台名称。
4. 严格输出一个 JSON 对象，不要输出 JSON 以外的内容。`;

const POST_VISION_PROMPT = `请仔细观察这些图片，提取适合写校园分享笔记的可见信息。不要识别或推断人物身份、姓名等隐私，不要编造地点、时间或事件。只输出一个 JSON 对象，不要输出 JSON 以外的内容：
{
  "scene": "画面场景，如大学图书馆靠窗自习位、夜晚操场夜跑、食堂餐盘、宿舍书桌",
  "subject": "画面主体",
  "details": ["有画面感的具体细节，如木质书桌、台灯暖光、窗外树影"],
  "mood": "氛围关键词",
  "topicHints": ["study | work | daily | social | market 中最匹配的 1-2 项"],
  "titleHints": ["2-3 个可用的标题切入角度"]
}`;

const POST_WRITER_PROMPT = `你是“青禾校园圈”的内容创作助手，擅长把图片里的校园生活写成真实、有细节、有价值的分享笔记。
写作规则：
1. 只根据图片识别事实与用户补充信息写作，不编造具体学校、分数、价格、时间、人名、成绩等无法确认的事实。
2. 第一人称、口语自然，像真实大学生分享，不写模板腔和营销广告，不出现“小红书”“爆款”等词。
3. 内容要有画面感和实际信息：结合图片里的具体细节，分享经验、方法、感受或轻松的故事，结尾用自然的问题邀请评论互动。
4. 严格输出一个 JSON 对象，不要输出 JSON 以外的内容。`;

function publicDir() {
  const direct = path.resolve(process.cwd(), "public");
  if (fs.existsSync(direct)) return direct;
  return path.resolve(process.cwd(), "apps/web/public");
}

async function loadImageAsDataUrl(rawUrl: string): Promise<string> {
  const clean = rawUrl.split("?")[0];
  let buffer: Buffer;
  if (clean.startsWith("/api/files/")) {
    const key = clean.slice("/api/files/".length);
    try {
      const stored = await readStoredFile(key);
      buffer = stored.buffer;
    } catch {
      throw new AppError("图片读取失败，请重新上传后再试", 422);
    }
  } else if (clean.startsWith("/demo/")) {
    const base = path.resolve(publicDir(), "demo");
    const target = path.resolve(base, clean.slice("/demo/".length));
    if (!target.startsWith(`${base}${path.sep}`)) {
      throw new AppError("图片地址不合法", 422);
    }
    try {
      buffer = await fsp.readFile(target);
    } catch {
      throw new AppError("示例图片不存在，请重新上传后再试", 422);
    }
  } else {
    throw new AppError("不支持该图片地址，请先上传图片", 422);
  }

  try {
    const compressed = await sharp(buffer)
      .rotate()
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${compressed.toString("base64")}`;
  } catch {
    throw new AppError("图片解析失败，请重新上传后再试", 422);
  }
}

function asStringArray(value: unknown, max = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
}

function cleanCopy(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "")
    .trim();
}

async function runVision(dataUrls: string[], prompt: string): Promise<{ result: VisionResult; facts: Record<string, unknown> }> {
  const content: ZhipuContentPart[] = [
    ...dataUrls.map((url) => ({ type: "image_url" as const, image_url: { url } })),
    { type: "text", text: prompt },
  ];
  const result = await callVisionWithFallback({ content, temperature: 0.25, maxTokens: 1100 });
  const facts = extractZhipuJson(result.content) ?? { raw: result.content.slice(0, 1800) };
  return { result, facts };
}

async function callWriter(system: string, prompt: string, maxTokens: number): Promise<{ content: string; model: string }> {
  const model = process.env.ZHIPU_MODEL?.trim() || "glm-4.7-flash";
  try {
    const content = await callZhipuModel({
      model,
      system,
      user: prompt,
      temperature: 0.58,
      maxTokens,
      timeoutMs: 50_000,
      attempts: 4,
    });
    return { content, model };
  } catch (error) {
    if (error instanceof ZhipuCallError) throw error.toAppError("AI 文案模型");
    throw error;
  }
}

async function generateListingCopy(
  dataUrls: string[],
  input: ReturnType<typeof aiImageWriterSchema.parse>,
  catRows: CategoryOption[],
) {
  const { result: vision, facts } = await runVision(dataUrls, LISTING_VISION_PROMPT);
  const writerPrompt = `请根据下面的视觉识别事实与用户信息，生成可直接发布的校园二手商品标题、描述、分类与成色建议。

视觉识别事实：
${JSON.stringify(facts, null, 2)}

用户补充信息：
${input.extraPrompt || "无"}

用户已填写信息（可信事实，可以自然融入，但不要逐字照抄或扩写未提供的参数）：
${JSON.stringify(
    {
      标题: input.title || "未填写",
      现有描述: input.description || "未填写",
      所选分类: input.categoryName || "未选择",
      所选成色: input.condition || "未选择",
      当前售价: input.priceYuan ?? "未填写",
      购入原价: input.originalPriceYuan ?? "未填写",
      校区区域: input.campusArea || "未填写",
    },
    null,
    2,
  )}

平台可选分类（只能从下面的叶子分类中选择最匹配的数字 id，不可选大类）：
${JSON.stringify(catRows.map((item) => ({ id: item.id, label: item.label })))}

请生成：
- title：12–28 字，包含物品名称、清晰可见的特征和成色信息，真实具体不浮夸，不编造无依据的型号或参数。
- description：160–240 字，第一人称、真诚自然的学生口吻，分成两段，段落之间用 \\n\\n 分隔。第一段写物品是什么、外观与可见配件；第二段写成色、适用人群与校园公共区域当面验货说明。未确认的细节不要写成事实，可用“具体成色以实物为准，可当面验货”等中性表达；用户没提供价格时不要写价格。
- categoryId：从平台叶子分类候选中选最匹配的一项，必须是最具体的子分类。
- condition：从 new / like_new / good / fair 四选一，结合视觉成色建议与用户填写成色，保持保守。
- conditionNote：20–40 字成色提醒，只说明图片中可见的外观或需要当面确认的细节，不写“无划痕”“无磨损”等绝对结论。

只输出 JSON：{"title":"","description":"","categoryId":1,"condition":"good","conditionNote":""}`;

  let parsed: Record<string, unknown> | null = null;
  let textModel = process.env.ZHIPU_MODEL?.trim() || "glm-4.7-flash";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const writer = await callWriter(LISTING_WRITER_PROMPT, writerPrompt, 1400);
    textModel = writer.model;
    parsed = extractZhipuJson(writer.content);
    if (parsed) break;
  }
  if (!parsed) throw new AppError("AI 生成的文案格式异常，请稍后重试", 502);

  const title = cleanCopy(parsed.title).slice(0, 60);
  const description = cleanCopy(parsed.description).slice(0, 2000);
  const categoryId = Number(parsed.categoryId);
  const category = catRows.find((item) => item.id === categoryId);
  const rawCondition = typeof parsed.condition === "string" ? parsed.condition.trim() : "";
  const condition: ListingCondition = ["new", "like_new", "good", "fair"].includes(rawCondition)
    ? (rawCondition as ListingCondition)
    : "good";
  if (title.length < 4 || description.length < 20 || !category) {
    throw new AppError("AI 生成的文案字段不完整，请重新生成", 502);
  }

  return {
    mode: "listing" as const,
    title,
    description,
    categoryId: category.id,
    categoryName: category.name,
    condition,
    conditionNote: typeof parsed.conditionNote === "string" ? parsed.conditionNote.trim().slice(0, 120) : "",
    visionSummary: {
      item: typeof facts.item === "string" ? facts.item : "",
      appearance: asStringArray(facts.appearance),
      visibleAccessories: asStringArray(facts.visibleAccessories),
    },
    visionModel: vision.model,
    visionFallbackUsed: vision.fallbackUsed,
    textModel,
  };
}

async function generatePostCopy(dataUrls: string[], input: ReturnType<typeof aiImageWriterSchema.parse>) {
  const { result: vision, facts } = await runVision(dataUrls, POST_VISION_PROMPT);
  const writerPrompt = `请根据下面的图片视觉信息与用户补充，生成一篇优质的青禾校园圈图文笔记。

图片视觉信息：
${JSON.stringify(facts, null, 2)}

用户补充信息（分享主题、想表达的内容或真实经历）：
${input.extraPrompt || "无"}

用户已填写信息（可信事实，可以自然融入）：
${JSON.stringify(
    {
      标题: input.title || "未填写",
      已有正文: input.description || "未填写",
      校区区域: input.campusArea || "未填写",
    },
    null,
    2,
  )}

请生成：
- title：10–28 字，具体、有画面感或有实用看点，可以带一个场景、方法或提问，不做夸张标题党，不使用 emoji。
- content：220–380 字，第一人称，分成 2–4 个自然段（段落之间用 \\n\\n 分隔）。开头直接切入场景、感受或问题；中间结合图片里的具体细节，分享经验、方法或故事，让同学有共鸣或收获；结尾用一个自然的问题邀请评论互动。不要出现小标题、编号列表或营销话术；如果分类是 market，可以自然提一句闲置在主页或可当面交易，否则不要硬广。
- category：从 study / work / daily / social / market 中选最匹配的一项（study 学习，图书馆自习、备考复习、课程攻略、书单优先选 study；work 工作实习；daily 日常；social 交友找搭子；market 晒闲置）。
- topics：可选 2–4 个简短标签词（不带 #，不写进正文）。

只输出 JSON：{"title":"","content":"","category":"daily","topics":["标签"]}`;

  let parsed: Record<string, unknown> | null = null;
  let textModel = process.env.ZHIPU_MODEL?.trim() || "glm-4.7-flash";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const writer = await callWriter(POST_WRITER_PROMPT, writerPrompt, 1800);
    textModel = writer.model;
    parsed = extractZhipuJson(writer.content);
    if (parsed) break;
  }
  if (!parsed) throw new AppError("AI 生成的笔记格式异常，请稍后重试", 502);

  const title = cleanCopy(parsed.title).slice(0, 30);
  const content = cleanCopy(parsed.content).slice(0, 1000);
  const rawCategory = typeof parsed.category === "string" ? parsed.category.trim() : "";
  const category: PostCategory = rawCategory in POST_CATEGORY_LABEL ? (rawCategory as PostCategory) : "daily";
  if (title.length < 2 || content.length < 10) {
    throw new AppError("AI 生成的笔记字段不完整，请重新生成", 502);
  }

  return {
    mode: "post" as const,
    title,
    content,
    category,
    categoryLabel: POST_CATEGORY_LABEL[category],
    topics: asStringArray(parsed.topics, 4),
    visionSummary: {
      scene: typeof facts.scene === "string" ? facts.scene : "",
      subject: typeof facts.subject === "string" ? facts.subject : "",
      mood: typeof facts.mood === "string" ? facts.mood : "",
    },
    visionModel: vision.model,
    visionFallbackUsed: vision.fallbackUsed,
    textModel,
  };
}

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法使用 AI 生成", 403);
    rateLimit(`ai-image-writer:${user.id}`, 15, 10 * 60 * 1000);
    const input = await parseJson(request, aiImageWriterSchema);
    const dataUrls = await Promise.all(input.imageUrls.slice(0, 4).map((url) => loadImageAsDataUrl(url)));

    if (input.mode === "listing") {
      const activeRows = await getDb()
        .select({ id: categories.id, name: categories.name, slug: categories.slug, parentId: categories.parentId })
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.sortOrder), asc(categories.id));
      const parentIds = new Set(activeRows.filter((row) => row.parentId !== null).map((row) => row.parentId as number));
      const parentNames = new Map(activeRows.map((row) => [row.id, row.name]));
      const catRows: CategoryOption[] = activeRows
        .filter((row) => !parentIds.has(row.id))
        .map((row) => ({
          id: row.id,
          name: row.name,
          slug: row.slug,
          label: row.parentId ? `${parentNames.get(row.parentId) ?? ""} / ${row.name}` : row.name,
        }));
      if (catRows.length === 0) throw new AppError("暂无可用的商品分类，请先在后台配置分类", 500);
      const data = await generateListingCopy(dataUrls, input, catRows);
      return ok(data);
    }

    const data = await generatePostCopy(dataUrls, input);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";