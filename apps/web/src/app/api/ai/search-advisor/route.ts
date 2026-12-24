import { aiSearchAdvisorSchema } from "@campus/shared";
import { handleRouteError, getClientKey, ok, parseJson, rateLimit } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { buildAdvisorResult } from "@/lib/ai-search";

const cache = new Map<string, { expiresAt: number; data: Awaited<ReturnType<typeof buildAdvisorResult>> }>();
const CACHE_TTL = 10 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const key = `ai-search:${user?.id ?? getClientKey(request)}`;
    rateLimit(key, 12, 10 * 60 * 1000);
    const input = await parseJson(request, aiSearchAdvisorSchema);
    const normalized = input.query.replace(/\s+/g, " ").trim().toLowerCase();
    const cached = cache.get(normalized);
    if (cached && cached.expiresAt > Date.now()) return ok(cached.data);
    const data = await buildAdvisorResult(input.query.trim(), user?.id);
    cache.set(normalized, { expiresAt: Date.now() + CACHE_TTL, data });
    if (cache.size > 100) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;