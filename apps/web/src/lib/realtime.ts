import "server-only";

export async function emitToUser(userId: string, event: string, payload: unknown) {
  const baseUrl = process.env.REALTIME_URL ?? "http://127.0.0.1:4001";
  const secret = process.env.REALTIME_INTERNAL_SECRET ?? "dev-realtime-secret";
  try {
    await fetch(`${baseUrl}/internal/emit`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-internal-secret": secret,
      },
      body: JSON.stringify({ room: `user:${userId}`, event, payload }),
      signal: AbortSignal.timeout(1200),
      cache: "no-store",
    });
  } catch {
    // 实时服务不可用时静默降级，客户端会通过轮询同步。
  }
}