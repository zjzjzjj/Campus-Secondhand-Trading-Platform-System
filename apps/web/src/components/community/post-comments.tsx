"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { relativeTime } from "@campus/shared";
import type { CommunityComment } from "@/lib/community";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ReportDialog } from "@/components/site/report-dialog";

type CommentItem = Omit<CommunityComment, "createdAt"> & { createdAt: string };

export function PostComments({
  postId,
  initialComments,
  isLoggedIn,
}: {
  postId: string;
  initialComments: CommentItem[];
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [items, setItems] = useState(initialComments);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setError("评论不能为空");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/community/posts/${postId}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "评论发布失败");
      const created = json.data as CommentItem;
      setItems((current) => [{ ...created, createdAt: String(created.createdAt), canDelete: true }, ...current]);
      setContent("");
      toast.success("评论已发布");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "评论发布失败";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function remove(commentId: string) {
    if (deleting) return;
    if (!window.confirm("确定删除这条评论吗？")) return;
    setDeleting(commentId);
    try {
      const response = await fetch(`/api/community/comments/${commentId}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !json.ok) throw new Error(json.error ?? "删除失败");
      setItems((current) => current.filter((item) => item.id !== commentId));
      toast.success("评论已删除");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "删除失败，请稍后再试");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section id="comments" className="scroll-mt-28 pt-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-bold text-ink">
          评论 <span className="text-sm font-medium text-ink-muted">{items.length}</span>
        </h2>
        <span className="text-[11px] text-ink-muted">友善交流，一起维护校园氛围</span>
      </div>

      {isLoggedIn ? (
        <form onSubmit={submit} className="mt-3.5">
          <div className="rounded-2xl border border-forest-900/12 bg-cream/55 p-3 transition focus-within:border-forest-500/60 focus-within:bg-paper focus-within:ring-4 focus-within:ring-forest-500/10">
            <textarea
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                if (error) setError(null);
              }}
              rows={2}
              maxLength={300}
              placeholder="说点什么，或者分享你的经验…"
              aria-label="写评论"
              className="w-full resize-none bg-transparent text-sm leading-6 text-ink outline-none placeholder:text-ink-muted/70"
            />
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[11px] text-ink-muted">{content.length}/300</span>
              <Button type="submit" size="sm" variant="primary" loading={loading} disabled={!content.trim()}>
                {loading ? null : <Send className="h-3.5 w-3.5" />}
                发布评论
              </Button>
            </div>
          </div>
          {error ? <p className="mt-1.5 text-xs text-coral">{error}</p> : null}
        </form>
      ) : (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-cream/60 px-4 py-3 text-sm text-ink-soft">
          <span>登录后可以点赞、收藏和评论</span>
          <Link
            href={`/login?next=${encodeURIComponent(pathname)}`}
            className="inline-flex h-8 items-center rounded-full bg-forest-800 px-4 text-xs font-medium text-paper transition hover:bg-forest-700"
          >
            去登录
          </Link>
        </div>
      )}

      <div className="mt-4 space-y-3.5">
        {items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-forest-900/12 px-4 py-7 text-center text-xs text-ink-muted">
            还没有评论，来聊第一句吧。
          </p>
        ) : (
          items.map((comment) => (
            <div key={comment.id} className="flex items-start gap-2.5">
              <Link href={`/community/user/${comment.author.id}`} className="shrink-0">
                <Avatar name={comment.author.name} src={comment.author.avatarUrl} size="sm" className="h-8 w-8" />
              </Link>
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-cream/65 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <Link
                    href={`/community/user/${comment.author.id}`}
                    className="text-xs font-semibold text-ink-soft transition hover:text-forest-800"
                  >
                    {comment.author.name}
                  </Link>
                  {comment.author.verificationStatus === "verified" ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-forest-500" title="已校园认证" />
                  ) : null}
                  <span className="text-[10px] text-ink-muted">{relativeTime(comment.createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-[13.5px] leading-6 text-ink">{comment.content}</p>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-ink-muted">
                  {comment.canDelete ? (
                    <button
                      type="button"
                      onClick={() => void remove(comment.id)}
                      disabled={deleting === comment.id}
                      className={cn("inline-flex items-center gap-1 transition hover:text-coral", deleting === comment.id && "opacity-50")}
                    >
                      {deleting === comment.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                      删除
                    </button>
                  ) : null}
                  {isLoggedIn ? (
                    <ReportDialog targetType="comment" targetId={comment.id} label="举报" compact />
                  ) : null}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}