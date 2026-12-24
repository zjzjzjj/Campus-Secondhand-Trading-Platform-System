"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Mail, Send, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { safeNextPath } from "@/lib/utils";

export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function sendCode() {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("请先输入正确的邮箱");
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, purpose: "register" }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "发送验证码失败");
      setCooldown(30);
      if (json.data.devCode) {
        setDevCode(json.data.devCode);
        setCode(json.data.devCode);
        toast.success(`演示环境验证码：${json.data.devCode}，已自动填入`);
      } else {
        toast.success("验证码已发送，请查收邮箱");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "发送失败，请重试";
      setError(message);
      toast.error(message);
    } finally {
      setSending(false);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("两次输入的密码不一致");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, code, password }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "注册失败，请检查信息");
      toast.success("注册成功，欢迎加入青禾集市");
      router.push(safeNextPath(next, "/me?welcome=1"));
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "注册失败，请重试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Join the market</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">加入青禾集市</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">先创建账号，再提交校园认证，就可以发布闲置和预约面交了。</p>

      <form onSubmit={onSubmit} className="mt-7 space-y-4">
        <Field label="昵称" required>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="同学们怎么称呼你"
              maxLength={24}
              className="pl-10"
            />
          </div>
        </Field>

        <Field label="邮箱" required>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@demo.edu.cn"
                autoComplete="email"
                className="pl-10"
              />
            </div>
            <Button type="button" variant="outline" size="md" onClick={sendCode} loading={sending} disabled={cooldown > 0} className="shrink-0">
              {cooldown > 0 ? `${cooldown}s 后重发` : "获取验证码"}
            </Button>
          </div>
        </Field>

        {devCode ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#e8c98a]/70 bg-[#fff6e3] px-3.5 py-2.5 text-xs text-[#80540d]">
            <Send className="h-3.5 w-3.5 shrink-0" />
            演示环境未配置 SMTP，验证码 <span className="font-mono font-bold tracking-widest">{devCode}</span> 已自动填入。
          </div>
        ) : null}

        <Field label="验证码" required>
          <Input
            required
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            placeholder="6 位邮箱验证码"
            className="tracking-[0.35em]"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="设置密码" required hint="至少 8 位，包含字母和数字">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="设置密码"
                className="pl-10"
              />
            </div>
          </Field>
          <Field label="确认密码" required>
            <Input
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="再次输入"
            />
          </Field>
        </div>

        {error ? <p className="rounded-xl bg-coral-soft px-3.5 py-2.5 text-xs text-[#a13820]">{error}</p> : null}

        <Button type="submit" size="lg" className="w-full" loading={loading}>
          创建账号
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-muted">
        已经有账号？
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="ml-1 font-semibold text-forest-800 link-underline">
          直接登录
        </Link>
      </p>
    </div>
  );
}