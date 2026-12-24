"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, ImagePlus, Loader2, Send, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { CAMPUS_NAME } from "@campus/shared";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";

export function VerificationForm({
  defaultSchool,
  defaultStudentNo,
  defaultNote,
  defaultProofUrl,
  rejectedNote,
}: {
  defaultSchool?: string;
  defaultStudentNo?: string;
  defaultNote?: string;
  defaultProofUrl?: string | null;
  rejectedNote?: string | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [school, setSchool] = useState(defaultSchool || CAMPUS_NAME);
  const [studentNo, setStudentNo] = useState(defaultStudentNo ?? "");
  const [note, setNote] = useState(defaultNote ?? "");
  const [proofUrl, setProofUrl] = useState(defaultProofUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("证明材料仅支持 JPG、PNG、WebP 图片");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error("图片不能超过 6MB");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body: form });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "上传失败");
      setProofUrl(json.data.url);
      toast.success("证明材料已上传");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "上传失败");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/verification", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ school, studentNo, note, proofUrl: proofUrl || null }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "提交失败，请重试");
      toast.success("认证资料已提交，等待管理员审核");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "提交失败，请重试";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {rejectedNote ? (
        <div className="rounded-2xl border border-coral/30 bg-coral-soft px-4 py-3 text-sm leading-6 text-[#a13820]">
          上次认证未通过：{rejectedNote}。请核对信息后重新提交。
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="学校" required>
          <Input required value={school} onChange={(event) => setSchool(event.target.value)} placeholder="青禾大学" maxLength={60} />
        </Field>
        <Field label="学号" required hint="仅用于管理员核验，不会在公开页面展示">
          <Input
            required
            value={studentNo}
            onChange={(event) => setStudentNo(event.target.value)}
            placeholder="例如：2023010208"
            maxLength={24}
          />
        </Field>
      </div>

      <Field label="补充说明" hint="选填，可以写学院、年级或学生证办理情况">
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="例如：新闻学院 2023 级本科生，校园卡和录取通知书可作为证明。"
          maxLength={200}
          className="min-h-24"
        />
      </Field>

      <div>
        <span className="label-base">证明材料（选填）</span>
        {proofUrl ? (
          <div className="relative inline-block">
            <img src={proofUrl} alt="认证证明材料" className="h-32 w-44 rounded-2xl border border-forest-900/10 object-cover" />
            <button
              type="button"
              onClick={() => setProofUrl("")}
              className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-forest-950 text-white shadow-soft"
              aria-label="移除证明材料"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex h-28 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-forest-700/20 bg-forest-50/50 text-sm text-ink-muted transition hover:border-forest-500 hover:bg-forest-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {uploading ? "上传中…" : "上传校园卡或学生证照片（可遮挡敏感信息）"}
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => upload(event.target.files?.[0])}
        />
      </div>

      {error ? <p className="rounded-xl bg-coral-soft px-3.5 py-2.5 text-xs text-[#a13820]">{error}</p> : null}

      <div className="flex flex-col gap-3 rounded-2xl bg-forest-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
          认证信息只用于校内身份核验，除昵称和认证状态外不会公开展示。
        </div>
        <Button type="submit" size="lg" loading={loading} className="shrink-0">
          <Send className="h-4 w-4" /> 提交认证
        </Button>
      </div>
      <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
        <BadgeCheck className="h-3.5 w-3.5 text-forest-600" />
        演示环境由管理员账号在后台审核，通常一分钟内可以完成。
      </p>
    </form>
  );
}