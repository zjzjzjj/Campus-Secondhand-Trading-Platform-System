"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { safeNextPath } from "@/lib/utils";

const demoAccounts = [
  { label: "买家 · 林小满", email: "buyer@demo.edu.cn", hint: "有收藏、聊天和交易订单" },
  { label: "卖家 · 陈予安", email: "seller@demo.edu.cn", hint: "有在售商品和待确认申请" },
  { label: "管理员", email: "admin@demo.edu.cn", hint: "进入管理后台处理举报与审核" },
];

export function LoginForm({ next }: { next?: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loginWith(emailValue: string, passwordValue: string) {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: emailValue, password: passwordValue }),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok || !json.ok) throw new Error(json.error ?? "登录失败，请检查邮箱和密码");
    return json.data as { role: string; name: string };
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await loginWith(email, password);
      toast.success(`欢迎回来，${data.name}`);
      const fallback = data.role === "admin" ? "/admin" : "/";
      window.location.replace(safeNextPath(next, fallback));
    } catch (err) {
      const message = err instanceof Error ? err.message : "登录失败，请重试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(demoEmail: string) {
    setError(null);
    setDemoLoading(demoEmail);
    setEmail(demoEmail);
    setPassword("Demo123456!");
    try {
      const data = await loginWith(demoEmail, "Demo123456!");
      toast.success(`已以 ${data.name} 身份登录`);
      const fallback = data.role === "admin" ? "/admin" : "/";
      window.location.replace(safeNextPath(next, fallback));
    } catch (err) {
      const message = err instanceof Error ? err.message : "演示账号登录失败";
      setError(message);
      toast.error(message);
    } finally {
      setDemoLoading(null);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Welcome back</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
        欢迎回到<span className="text-gradient-ink">青禾集市</span>
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">登录后继续聊天、查看交易订单，或者发布新的闲置。</p>

      <form onSubmit={onSubmit} className="mt-7 space-y-4">
        <Field label="邮箱" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@demo.edu.cn"
              className="pl-10"
            />
          </div>
        </Field>
        <Field label="密码" required error={error}>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="输入密码"
              className="pl-10"
            />
          </div>
        </Field>

        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!ready || Boolean(demoLoading)}>
          登录
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-muted">
        还没有账号？
        <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="ml-1 font-semibold text-forest-800 link-underline">
          注册加入集市
        </Link>
      </p>

      {process.env.NEXT_PUBLIC_DEMO_MODE !== "false" ? (
        <div className="mt-8 rounded-2xl border border-forest-900/10 bg-paper/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-forest-600">演示账号 · 一键登录</p>
            <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] text-ink-muted">密码 Demo123456!</span>
          </div>
          <div className="mt-3 space-y-2">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => quickLogin(account.email)}
                disabled={!ready || loading || Boolean(demoLoading)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-forest-900/10 bg-white px-3.5 py-2.5 text-left transition hover:border-forest-500 hover:bg-forest-50/40 disabled:opacity-60"
              >
                <span>
                  <span className="block text-sm font-semibold text-ink">{account.label}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-muted">{account.hint}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-forest-700">
                  {demoLoading === account.email ? "登录中…" : "进入 →"}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}