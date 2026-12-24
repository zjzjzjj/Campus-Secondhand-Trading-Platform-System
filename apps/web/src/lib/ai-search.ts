import "server-only";
import { getCategories, getListingCards, type ListingCardData } from "./listings";
import { callZhipuModel, extractZhipuJson } from "./zhipu";

export type AdvisorResult = {
  summary: string;
  recommendations: string[];
  categoryLinks: { name: string; slug: string; href: string }[];
  suggestedQueries: { label: string; href: string }[];
  items: ListingCardData[];
  moreHref: string;
};

type CategoryRow = Awaited<ReturnType<typeof getCategories>>[number];

type AdvisorIntent = {
  summary: string;
  recommendations: string[];
  categorySlugs: string[];
  keywords: string[];
  maxPriceYuan: number | null;
  searchQueries: string[];
};

const SYSTEM_PROMPT = `你是“青禾集市”校园二手平台的选品助手，熟悉大学生在校园内买卖闲置的需求。
请理解用户的自然语言需求，从给定分类中选择最匹配的品类，并给出具体搜索词。
要求：
1. 只输出 JSON，不要输出 JSON 以外的任何内容。
2. categorySlugs 只能从下方提供的分类 slug 中选择，优先选择最具体的子类，最多 4 个。
3. keywords 为 3-6 个适合站内搜索的中文关键词，避免品牌广告和空泛词。
4. searchQueries 为 2-4 个用户可直接点击的搜索词。
5. summary 用 25-55 个中文字概括需求并说明推荐方向。
6. recommendations 为 2-4 个推荐品类/商品方向短语，如“考研书籍”“辅导资料”“降噪耳机”。
7. 不确定预算时 maxPriceYuan 为 null，不要编造预算。
JSON 格式：{"summary":"...","recommendations":["..."],"categorySlugs":["..."],"keywords":["..."],"maxPriceYuan":null,"searchQueries":["..."]}`;

const RULES: Array<{
  test: RegExp;
  summary: string;
  recommendations: string[];
  categorySlugs: string[];
  keywords: string[];
  searchQueries: string[];
}> = [
  {
    test: /考研|研究生|大三|大四|计算机|软件|编程|代码|算法|自学/,
    summary: "准备考研或计算机方向学习，优先看考研资料、教材、专业书和长时间自习用的数码好物。",
    recommendations: ["考研书籍", "辅导资料", "专业教材", "学习数码"],
    categorySlugs: ["kaoyan", "public-course-books", "major-textbooks", "peripherals", "audio"],
    keywords: ["考研", "真题", "教材", "辅导资料", "数据结构", "降噪耳机"],
    searchQueries: ["考研英语", "考研数学", "数据结构教材", "降噪耳机"],
  },
  {
    test: /宿舍|开学|大一|新生|布置|收纳|台灯|生活|租房/,
    summary: "宿舍生活与桌面整理场景，优先看台灯、收纳、小电器和床品等实用好物。",
    recommendations: ["宿舍电器", "收纳整理", "床品家纺", "学习文具"],
    categorySlugs: ["dorm-appliances", "storage", "bedding", "stationery"],
    keywords: ["宿舍", "台灯", "收纳", "床帘", "小电器"],
    searchQueries: ["宿舍台灯", "收纳箱", "宿舍床帘", "插线板"],
  },
  {
    test: /运动|健身|跑步|球|骑行|自行车|露营|滑板|体测/,
    summary: "运动与户外场景，优先看健身器材、球拍、骑行装备和露营用品。",
    recommendations: ["健身器材", "球类运动", "骑行装备", "露营户外"],
    categorySlugs: ["fitness", "ball-sports", "cycling", "camping", "skate"],
    keywords: ["健身", "羽毛球", "自行车", "露营", "瑜伽垫"],
    searchQueries: ["瑜伽垫", "羽毛球拍", "通勤自行车", "露营椅"],
  },
  {
    test: /摄影|拍照|相机|拍立得|扫街|旅行|拍vlog|视频/,
    summary: "摄影与记录生活场景，优先看相机、镜头配件和适合随身携带的数码装备。",
    recommendations: ["相机摄影", "充电配件", "数码配件", "旅行好物"],
    categorySlugs: ["cameras", "chargers", "audio", "other-goods"],
    keywords: ["相机", "拍立得", "镜头", "充电宝", "摄影"],
    searchQueries: ["拍立得", "微单相机", "充电宝", "相机包"],
  },
  {
    test: /穿搭|衣服|鞋|包|美妆|护肤|香水|帽子|首饰/,
    summary: "日常穿搭与美妆护理场景，优先看外套、鞋靴、包袋和护肤香氛。",
    recommendations: ["上衣外套", "鞋靴", "箱包配饰", "美妆护肤"],
    categorySlugs: ["tops-jackets", "shoes", "bags-accessories", "skincare"],
    keywords: ["外套", "运动鞋", "托特包", "香水", "护肤"],
    searchQueries: ["复古外套", "运动鞋", "帆布包", "香水"],
  },
  {
    test: /乐器|吉他|尤克里里|钢琴|演出|门票|手办|积木|桌游/,
    summary: "兴趣娱乐与演出场景，优先看乐器、手办积木和演出票券。",
    recommendations: ["乐器", "手办玩具", "演出门票", "桌游好物"],
    categorySlugs: ["instruments", "collectibles", "event-tickets", "other-goods"],
    keywords: ["吉他", "尤克里里", "手办", "门票", "桌游"],
    searchQueries: ["民谣吉他", "尤克里里", "手办", "演出门票"],
  },
];

function heuristicIntent(query: string, categories: CategoryRow[]): AdvisorIntent {
  const slugs = new Set(categories.map((item) => item.slug));
  const rule = RULES.find((item) => item.test.test(query));
  if (rule) {
    return {
      summary: rule.summary,
      recommendations: rule.recommendations,
      categorySlugs: rule.categorySlugs.filter((slug) => slugs.has(slug)),
      keywords: rule.keywords,
      maxPriceYuan: null,
      searchQueries: rule.searchQueries,
    };
  }
  const matchedCategories = categories
    .filter((item) => item.parentId !== null && query.includes(item.name.slice(0, 2)))
    .map((item) => item.slug)
    .slice(0, 3);
  const fallbackSlugs = matchedCategories.length > 0 ? matchedCategories : categories.filter((c) => c.parentId !== null).slice(0, 3).map((c) => c.slug);
  return {
    summary: "根据你的描述，先推荐几类同学常出的闲置，也可以直接搜搜看。",
    recommendations: ["热门闲置", "同学们常出的好物"],
    categorySlugs: fallbackSlugs,
    keywords: [query.slice(0, 12), ...query.split(/[，,。！!？?\s]+/).filter((w) => w.length >= 2).slice(0, 3)],
    maxPriceYuan: null,
    searchQueries: [query.slice(0, 12), ...matchedCategories.slice(0, 2)],
  };
}

function cleanStringArray(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, 24))
        .filter(Boolean),
    ),
  ).slice(0, max);
}

export async function buildAdvisorResult(query: string, viewerId?: string | null): Promise<AdvisorResult> {
  const categories = await getCategories(true);
  const leafCategories = categories.filter((item) => item.parentId !== null);
  const bySlug = new Map(leafCategories.map((item) => [item.slug, item]));
  const byAnySlug = new Map(categories.map((item) => [item.slug, item]));
  let intent: AdvisorIntent | null = null;

  try {
    const categoryList = leafCategories.map((item) => ({
      slug: item.slug,
      name: `${categories.find((c) => c.id === item.parentId)?.name ?? ""}/${item.name}`,
    }));
    const raw = await callZhipuModel({
      model: process.env.ZHIPU_MODEL?.trim() || "glm-4.7-flash",
      system: SYSTEM_PROMPT,
      user: `可选分类：${JSON.stringify(categoryList)}\n用户需求：${query}`,
      temperature: 0.35,
      maxTokens: 700,
      timeoutMs: 25_000,
      attempts: 3,
      retryDelaysMs: [1200, 2500],
    });
    const parsed = extractZhipuJson(raw);
    if (parsed) {
      const summary = typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 120) : "";
      const rawSlugs = cleanStringArray(parsed.categorySlugs, 6);
      const categorySlugs = Array.from(
        new Set(
          rawSlugs.flatMap((slug) => {
            const matched = byAnySlug.get(slug);
            if (!matched) return [];
            if (matched.parentId !== null) return [matched.slug];
            return categories.filter((item) => item.parentId === matched.id).map((item) => item.slug);
          }),
        ),
      ).slice(0, 4);
      const keywords = cleanStringArray(parsed.keywords, 6);
      const recommendations = cleanStringArray(parsed.recommendations, 4);
      const searchQueries = cleanStringArray(parsed.searchQueries, 4);
      const maxPriceRaw = Number(parsed.maxPriceYuan);
      const maxPriceYuan = Number.isFinite(maxPriceRaw) && maxPriceRaw >= 10 && maxPriceRaw <= 100000 ? Math.round(maxPriceRaw) : null;
      if (summary && keywords.length > 0 && (categorySlugs.length > 0 || searchQueries.length > 0)) {
        intent = {
          summary,
          recommendations: recommendations.length > 0 ? recommendations : keywords.slice(0, 3),
          categorySlugs,
          keywords,
          maxPriceYuan,
          searchQueries: searchQueries.length > 0 ? searchQueries : keywords.slice(0, 3),
        };
      }
    }
  } catch (error) {
    console.warn("[ai-search] advisor fallback:", error instanceof Error ? error.message : error);
  }

  if (!intent) intent = heuristicIntent(query, categories);
  if (intent.categorySlugs.length === 0) {
    intent.categorySlugs = categories.filter((c) => c.parentId !== null).slice(0, 2).map((c) => c.slug);
  }

  const categoryRows = intent.categorySlugs.map((slug) => bySlug.get(slug)).filter(Boolean) as CategoryRow[];
  const [categoryResults, keywordResults] = await Promise.all([
    Promise.all(categoryRows.map((item) => getListingCards({ category: item.slug, pageSize: 4, sort: "hot" }, viewerId))),
    Promise.all(intent.keywords.slice(0, 4).map((keyword) => getListingCards({ q: keyword, pageSize: 4, sort: "hot" }, viewerId))),
  ]);

  const merged: ListingCardData[] = [];
  const seen = new Set<string>();
  const addItems = (items: ListingCardData[]) => {
    for (const item of items) {
      if (seen.has(item.id)) continue;
      if (intent?.maxPriceYuan && item.priceCents > intent.maxPriceYuan * 100) continue;
      seen.add(item.id);
      merged.push(item);
      if (merged.length >= 8) return;
    }
  };
  for (const result of categoryResults) addItems(result.items);
  for (const result of keywordResults) addItems(result.items);
  if (merged.length === 0) {
    const hot = await getListingCards({ sort: "hot", pageSize: 8 }, viewerId);
    addItems(hot.items);
  }

  const categoryLinks = categoryRows.slice(0, 4).map((item) => ({
    name: item.name,
    slug: item.slug,
    href: `/listings?category=${item.slug}`,
  }));
  const suggestedQueries = Array.from(new Set(intent.searchQueries)).slice(0, 4).map((label) => ({
    label,
    href: `/listings?q=${encodeURIComponent(label)}`,
  }));
  const moreHref = categoryLinks[0]?.href ?? suggestedQueries[0]?.href ?? `/listings?q=${encodeURIComponent(intent.keywords[0] ?? query.slice(0, 12))}`;

  return {
    summary: intent.summary,
    recommendations: intent.recommendations,
    categoryLinks,
    suggestedQueries,
    items: merged.slice(0, 8),
    moreHref,
  };
}