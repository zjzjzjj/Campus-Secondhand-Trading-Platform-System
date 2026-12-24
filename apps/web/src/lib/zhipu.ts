import "server-only";
import { AppError } from "./api";

export type ZhipuContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

type ZhipuResponse = {
  choices?: { message?: { content?: string; reasoning_content?: string } }[];
  error?: { code?: string; message?: string };
};

type ZhipuCallInput = {
  model: string;
  system?: string;
  user: string | ZhipuContentPart[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  attempts?: number;
  retryDelaysMs?: number[];
};

export class ZhipuCallError extends Error {
  kind: "capacity" | "auth" | "timeout" | "network" | "bad_response" | "upstream";
  upstreamStatus?: number;

  constructor(kind: ZhipuCallError["kind"], message: string, upstreamStatus?: number) {
    super(message);
    this.kind = kind;
    this.upstreamStatus = upstreamStatus;
  }

  toAppError(label: string): AppError {
    switch (this.kind) {
      case "capacity":
        return new AppError(`${label}当前使用人数较多，请稍后再试`, 429);
      case "auth":
        return new AppError(`${label}鉴权失败，请检查智谱 API Key 配置`, 502);
      case "timeout":
        return new AppError(`${label}响应超时了，请稍后再试`, 504);
      case "network":
        return new AppError(`无法连接${label}，请检查网络后重试`, 502);
      case "bad_response":
        return new AppError(`${label}返回内容异常，请稍后重试`, 502);
      default:
        return new AppError(`${label}暂时不可用，请稍后再试`, 502);
    }
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 免费 Flash 模型高峰期容易瞬时 429，退避拉长并多留几次尝试
const RETRY_DELAYS = [1800, 3500, 6000, 9000];

export async function callZhipuModel({
  model,
  system,
  user,
  temperature = 0.5,
  maxTokens = 1600,
  timeoutMs = 50_000,
  attempts = 5,
  retryDelaysMs = RETRY_DELAYS,
}: ZhipuCallInput): Promise<string> {
  const apiKey = process.env.ZHIPU_API_KEY;
  if (!apiKey) {
    throw new AppError("AI 服务尚未配置 API Key，请先在 .env 中设置 ZHIPU_API_KEY", 503);
  }
  const baseUrl = (process.env.ZHIPU_BASE_URL ?? "https://open.bigmodel.cn/api/paas/v4").replace(/\/+$/, "");
  const messages: Array<{ role: "system" | "user"; content: string | ZhipuContentPart[] }> = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({ role: "user", content: user });

  const body = JSON.stringify({
    model,
    messages,
    stream: false,
    temperature,
    max_tokens: maxTokens,
    thinking: { type: "disabled" },
  });

  let lastError: ZhipuCallError | null = null;
  const totalAttempts = Math.max(1, attempts);

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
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
        lastError = new ZhipuCallError("bad_response", "模型返回内容为空");
      } else if (response.status === 429 || response.status >= 500 || data?.error?.code === "1305") {
        const upstreamMessage = data?.error?.message ?? "模型当前访问量较大";
        console.warn(`[zhipu] ${model} upstream ${response.status} (attempt ${attempt}): ${upstreamMessage}`);
        lastError = new ZhipuCallError("capacity", upstreamMessage, response.status);
      } else if (response.status === 401 || response.status === 403) {
        console.error(`[zhipu] ${model} upstream auth failed: ${response.status}`);
        throw new ZhipuCallError("auth", "智谱 API 鉴权失败", response.status);
      } else {
        console.error(`[zhipu] ${model} upstream error ${response.status}: ${text.slice(0, 200)}`);
        throw new ZhipuCallError("upstream", "模型请求失败", response.status);
      }
    } catch (error) {
      if (error instanceof ZhipuCallError) {
        if (error.kind === "auth" || error.kind === "upstream") throw error;
        lastError = error;
      } else if (error instanceof Error && error.name === "AbortError") {
        lastError = new ZhipuCallError("timeout", "模型响应超时");
      } else if (error instanceof AppError) {
        throw error;
      } else {
        console.error("[zhipu] request failed", error instanceof Error ? error.message : error);
        lastError = new ZhipuCallError("network", "无法连接模型服务");
      }
    } finally {
      clearTimeout(timer);
    }

    if (attempt < totalAttempts) {
      const delay = retryDelaysMs[Math.min(attempt - 1, retryDelaysMs.length - 1)] ?? 2000;
      await sleep(delay);
    }
  }

  throw lastError ?? new ZhipuCallError("upstream", "模型暂时不可用");
}

export function extractZhipuJson(content: string): Record<string, unknown> | null {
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

export async function callVisionWithFallback(input: {
  content: ZhipuContentPart[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<{ content: string; model: string; fallbackUsed: boolean }> {
  const primary = process.env.ZHIPU_VISION_MODEL?.trim() || "glm-4.6v-flash";
  const fallback = process.env.ZHIPU_VISION_FALLBACK_MODEL?.trim() || "glm-4.6v";
  const candidates = [primary, ...(fallback && fallback !== primary ? [fallback] : [])];
  let lastError: unknown = null;

  for (let index = 0; index < candidates.length; index += 1) {
    const model = candidates[index];
    const isPrimary = index === 0;
    try {
      const content = await callZhipuModel({
        model,
        user: input.content,
        temperature: input.temperature ?? 0.25,
        maxTokens: input.maxTokens ?? 1200,
        timeoutMs: input.timeoutMs ?? 55_000,
        attempts: isPrimary ? 4 : 2,
        // 免费视觉模型高峰期常返回瞬时 429，需要比文本模型更长一点的退避
        retryDelaysMs: isPrimary ? [2500, 4000, 6000] : [2500],
      });
      return { content, model, fallbackUsed: !isPrimary };
    } catch (error) {
      lastError = error;
      if (error instanceof ZhipuCallError && (error.kind === "auth" || error.kind === "upstream")) break;
      if (!isPrimary) break;
      console.warn(`[zhipu] vision primary ${model} unavailable, trying fallback ${fallback || "(none)"}`);
    }
  }

  if (lastError instanceof ZhipuCallError) throw lastError.toAppError("AI 识图");
  throw lastError instanceof Error ? lastError : new AppError("AI 识图暂时不可用，请稍后再试", 502);
}