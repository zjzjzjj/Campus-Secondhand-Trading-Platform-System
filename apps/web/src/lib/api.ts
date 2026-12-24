import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export function handleRouteError(error: unknown) {
  if (error instanceof AppError) {
    return fail(error.message, error.status);
  }
  if (error instanceof ZodError) {
    return fail(error.issues[0]?.message ?? "参数校验失败", 422);
  }
  const message = error instanceof Error ? error.message : "";
  if (message.includes("Duplicate entry")) {
    return fail("数据已存在，请勿重复提交", 409);
  }
  console.error("[api] 未处理异常", error);
  return fail("服务暂时不可用，请稍后再试", 500);
}

export async function parseJson<S extends ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AppError("请求格式不正确", 400);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new AppError(result.error.issues[0]?.message ?? "参数校验失败", 422);
  }
  return result.data;
}

export function requireApiUser<T>(user: T | null): T {
  if (!user) throw new AppError("请先登录", 401);
  return user;
}

export function requireApiAdmin<T extends { role: string }>(user: T | null): T {
  const current = requireApiUser(user);
  if (current.role !== "admin") throw new AppError("没有管理员权限", 403);
  return current;
}

export function getClientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return (forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "local").trim();
}

const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    throw new AppError("操作过于频繁，请稍后再试", 429);
  }
}