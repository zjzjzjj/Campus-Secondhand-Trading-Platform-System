import { listingAiSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

type AiAction = "generate" | "optimize" | "estimate";

type AiContext = {
  action: AiAction;
  title: string;
  description: string;
  categoryName: string;
  condition: string;
  priceYuan: number | null;
  originalPriceYuan: number | null;
  campusArea: string;
  extraPrompt: string;
};

type ZhipuResponse = {
  choices?: { message?: { content?: string; reasoning_content?: string } }[];
  error?: { code?: string; message?: string };
};

const SYSTEM_PROMPT = `你是“青禾集市”校园二手交易平台的发布助手，熟悉中国高校学生的闲置交易场景。
写作要求：
1. 语言自然、具体、可信，像真实学生写的闲置描述，不要模板腔和夸张营销话术。
2. 不编造未提供的关键事实，不擅自补充版本、内存、网络制式、保修、购买渠道等信息，不使用“全网最低”“绝对正品”“100%”等绝对化表述。
3. 如实提醒成色与瑕疵，不鼓励脱离平台沟通或提前转账。
4. 严格按用户要求的 JSON 格式输出，不要输出 JSON 以外的任何内容。`;

function buildPrompt(input: AiContext) {
  const facts = {
    商品标题: input.title || "未填写",
    现有描述: input.description || "未填写",
    分类: input.categoryName || "未填写",
    成色: input.condition || "未填写",
    当前售价: input.priceYuan ?? "未填写",
    购入原价: input.originalPriceYuan ?? "未填写",
    校区区域: input.campusArea || "未填写",
    用户补充: input.extraPrompt || "无",
  };

  if (input.action === "estimate") {
    return `请根据下面的校园二手商品信息，给出合理的人民币估价。
${JSON.stringify(facts, null, 2)}

要求：
- 结合成色、配件、购入原价和校园线下当面交易场景，给出保守合理的价格区间。
- minPrice、maxPrice、suggestedPrice 都必须是正整数（单位：元），suggestedPrice 必须介于 minPrice 和 maxPrice 之间。
- 不要补充用户未提供的版本（如“全网通”）、内存、保修、购买渠道等细节，理由只依据已知信息和通用二手折旧规律。
- reason 用 40-80 个中文字说明估价依据，提及成色、配件或同类行情中的主要因素。
- 只输出 JSON：{"minPrice": 数字, "maxPrice": 数字, "suggestedPrice": 数字, "reason": "估价依据"}`;
  }

  if (input.action === "optimize") {
    return `请在不改变事实的前提下优化下面这段校园二手商品描述。
${JSON.stringify(facts, null, 2)}

要求：
- 保留品牌型号、成色、使用时长、配件、瑕疵和出物原因等已知信息，不添加未提供的事实或版本、保修、渠道信息。
- 结构清楚、口语自然，突出对买家有用的信息，约 140-220 字。
- 不要使用“闲鱼”“小红书”等站外平台名称，不要编造购买渠道。
- 只输出 JSON：{"description": "优化后的商品描述"}`;
  }

  return `请根据下面的信息，为校园二手平台写一段可直接发布的商品描述。
${JSON.stringify(facts, null, 2)}

要求：
- 如果标题和补充信息较少，就用中性、留有余地的表述，不要编造具体购入时间、价格、版本、保修或瑕疵。
- 写清物品情况、成色与使用感受、配件或瑕疵、出物原因或面交说明，约 140-220 字。
- 不要写“价格面议”“不急售”“全网最低”等空泛或夸张套话；没有填写价格时不要提及价格。
- 语气真诚自然，适合学生之间当面交易。
- 只输出 JSON：{"description": "商品描述"}`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJson(content: string): Record<string, unknown> | null {
  const cleaned = content.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function callZhipu(prompt: string) {
  const apiKey = process.env.ZHIPU_API_KEY;
  if (!apiKey) {
    throw new AppError("AI 助手尚未配置 API Key，请先在 .env 中设置 ZHIPU_API_KEY", 503);
  }
  const baseUrl = (process.env.ZHIPU_BASE_URL ?? "https://open.bigmodel.cn/api/paas/v4").replace(/\/+$/, "");
  const model = process.env.ZHIPU_MODEL ?? "glm-4.7-flash";
  const body = JSON.stringify({
    model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt },
    ],
    stream: false,
    temperature: 0.55,
    max_tokens: 1800,
    // GLM-4.7-Flash 默认会先输出 reasoning_content，发布场景不需要深度思考，关闭后可显著提速
    thinking: { type: "disabled" },
  });

  let lastError: AppError | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      let data: ZhipuResponse | null = null;
      try {
        data = JSON.parse(text) as ZhipuResponse;
      } catch {
        data = null;
      }

      if (response.ok) {
        const content = data?.choices?.[0]?.message?.content?.trim() ?? "";
        if (content) return content;
        lastError = new AppError("AI 助手没有返回有效内容，请稍后再试", 502);
      } else if (response.status === 429 || response.status >= 500) {
        const upstreamMessage = data?.error?.message ?? "模型当前访问量较大";
        console.warn(`[ai-assistant] upstream ${response.status}: ${upstreamMessage}`);
        lastError = new AppError("AI 助手当前使用人数较多，请稍后再试", response.status === 429 ? 429 : 502);
      } else if (response.status === 401 || response.status === 403) {
        console.error(`[ai-assistant] upstream auth failed: ${response.status}`);
        lastError = new AppError("AI 助手鉴权失败，请检查智谱 API Key 配置", 502);
      } else {
        console.error(`[ai-assistant] upstream error ${response.status}: ${text.slice(0, 200)}`);
        lastError = new AppError("AI 助手暂时不可用，请稍后再试", 502);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        lastError = new AppError("AI 思考超时了，请稍后再试", 504);
      } else {
        console.error("[ai-assistant] request failed", error instanceof Error ? error.message : error);
        lastError = new AppError("无法连接 AI 助手，请检查网络后重试", 502);
      }
    } finally {
      clearTimeout(timer);
    }
    if (attempt < 3) await sleep(attempt * 900);
  }
  throw lastError ?? new AppError("AI 助手暂时不可用，请稍后再试", 502);
}

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    rateLimit(`ai-assistant:${user.id}`, 30, 10 * 60 * 1000);
    const input = await parseJson(request, listingAiSchema);

    if (input.action === "generate" && input.title.length < 2 && input.extraPrompt.length < 4) {
      throw new AppError("先填写商品标题，或补充一句物品信息，AI 才能帮你写描述", 422);
    }
    if (input.action === "optimize" && input.description.length < 10) {
      throw new AppError("先写一段商品描述，或使用「帮我写描述」生成初稿", 422);
    }
    if (input.action === "estimate" && input.title.length < 2 && input.extraPrompt.length < 4) {
      throw new AppError("先填写商品标题，AI 才能更准确地帮你估价", 422);
    }

    const content = await callZhipu(
      buildPrompt({
        ...input,
        priceYuan: input.priceYuan ?? null,
        originalPriceYuan: input.originalPriceYuan ?? null,
      }),
    );
    const parsed = extractJson(content);

    if (input.action === "estimate") {
      const minPrice = Math.round(Number(parsed?.minPrice));
      const maxPrice = Math.round(Number(parsed?.maxPrice));
      let suggestedPrice = Math.round(Number(parsed?.suggestedPrice));
      if (![minPrice, maxPrice, suggestedPrice].every((value) => Number.isFinite(value) && value > 0)) {
        throw new AppError("AI 返回的估价格式异常，请稍后重试", 502);
      }
      const low = Math.min(minPrice, maxPrice);
      const high = Math.max(minPrice, maxPrice);
      suggestedPrice = Math.min(Math.max(suggestedPrice, low), high);
      const reason = typeof parsed?.reason === "string" ? parsed.reason.trim().slice(0, 200) : "";
      return ok({ action: input.action, minPrice: low, maxPrice: high, suggestedPrice, reason });
    }

    let description =
      typeof parsed?.description === "string" ? parsed.description.trim() : "";
    if (!description) {
      // 模型偶尔会直接返回正文而不是 JSON，此时直接作为描述使用
      const fallback = content.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
      if (fallback && !fallback.startsWith("{") && fallback.length >= 10) {
        description = fallback;
      }
    }
    if (description.length < 10) {
      throw new AppError("AI 返回的描述格式异常，请稍后重试", 502);
    }
    return ok({ action: input.action, description: description.slice(0, 2000) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";