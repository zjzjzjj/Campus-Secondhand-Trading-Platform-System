"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function useCreate(endpoint: string, buildPayload: (...args: any[]) => unknown, successText: string) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(...args: any[]) {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(buildPayload(...args)),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "保存失败");
      toast.success(successText);
      router.refresh();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "保存失败";
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setLoading(false);
    }
  }
  return { submit, loading, error };
}

export function CategoryForm({ parents = [] }: { parents?: { id: number; name: string }[] }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#E6F2E2");
  const [parentId, setParentId] = useState<string>(parents[0] ? String(parents[0].id) : "");
  const { submit, loading, error } = useCreate(
    "/api/admin/categories",
    () => ({ name, icon: "Package", color, parentId: parentId === "" ? null : Number(parentId) }),
    "分类已添加",
  );
  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (await submit()) setName("");
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 rounded-2xl border border-forest-900/10 bg-cream/50 p-3.5">
      <p className="text-xs font-semibold text-ink">新增分类</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[130px_minmax(0,1fr)_44px_auto] sm:items-center">
        <select
          value={parentId}
          onChange={(event) => setParentId(event.target.value)}
          aria-label="所属大类"
          className="h-9 rounded-lg border border-forest-900/15 bg-paper px-2 text-xs text-ink outline-none focus:border-forest-500"
        >
          <option value="">作为一级大类</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.id}>归属：{parent.name}</option>
          ))}
        </select>
        <Input required value={name} onChange={(event) => setName(event.target.value)} placeholder="分类名称" maxLength={20} className="h-9 min-w-28 text-xs" />
        <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="分类颜色" className="h-9 w-10 cursor-pointer rounded-lg border border-forest-900/10 bg-paper p-1" />
        <Button type="submit" size="sm" loading={loading}><Plus className="h-3.5 w-3.5" /> 添加</Button>
      </div>
      {error ? <p className="mt-2 text-[11px] text-coral">{error}</p> : null}
    </form>
  );
}

export function AnnouncementForm() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const { submit, loading, error } = useCreate("/api/admin/announcements", () => ({ title, content }), "公告已发布");
  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (await submit()) {
      setTitle("");
      setContent("");
    }
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 rounded-2xl border border-forest-900/10 bg-cream/50 p-3.5">
      <p className="text-xs font-semibold text-ink">发布新公告</p>
      <div className="mt-2 space-y-2">
        <Input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="公告标题" maxLength={80} className="h-9 text-xs" />
        <textarea
          required
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="公告内容，最多 300 字"
          maxLength={300}
          className="input-base min-h-20 py-2 text-xs"
        />
        <Button type="submit" size="sm" loading={loading}><Plus className="h-3.5 w-3.5" /> 发布公告</Button>
      </div>
      {error ? <p className="mt-2 text-[11px] text-coral">{error}</p> : null}
    </form>
  );
}

export function WordForm() {
  const [word, setWord] = useState("");
  const { submit, loading, error } = useCreate("/api/admin/sensitive-words", () => ({ word }), "敏感词已添加");
  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (await submit()) setWord("");
  }
  return (
    <form onSubmit={onSubmit} className="mt-4 flex flex-wrap gap-2">
      <Input required value={word} onChange={(event) => setWord(event.target.value)} placeholder="输入要拦截的词" maxLength={30} className="h-9 min-w-32 flex-1 text-xs" />
      <Button type="submit" size="sm" loading={loading}><Plus className="h-3.5 w-3.5" /> 添加</Button>
      {error ? <p className="w-full text-[11px] text-coral">{error}</p> : null}
    </form>
  );
}