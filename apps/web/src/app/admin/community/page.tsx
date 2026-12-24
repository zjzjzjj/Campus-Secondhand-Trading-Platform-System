import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Eye, Heart, MessageCircle, NotebookPen } from "lucide-react";
import { getDb, listings, posts, users } from "@campus/db";
import { POST_CATEGORY_LABEL, cnDate } from "@campus/shared";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { AdminPostActions } from "@/components/admin/admin-post-actions";

export const dynamic = "force-dynamic";

export default async function AdminCommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: statusParam } = await searchParams;
  const status = statusParam === "published" || statusParam === "hidden" ? statusParam : "";
  const db = getDb();
  const baseQuery = db
    .select({
      id: posts.id,
      title: posts.title,
      content: posts.content,
      category: posts.category,
      status: posts.status,
      likeCount: posts.likeCount,
      favoriteCount: posts.favoriteCount,
      commentCount: posts.commentCount,
      viewCount: posts.viewCount,
      createdAt: posts.createdAt,
      authorId: users.id,
      authorName: users.name,
      authorEmail: users.email,
      authorVerification: users.verificationStatus,
      listingId: listings.id,
      listingTitle: listings.title,
    })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .leftJoin(listings, eq(posts.listingId, listings.id))
    .orderBy(desc(posts.createdAt))
    .limit(100);
  const rows = status ? await baseQuery.where(eq(posts.status, status as "published" | "hidden")) : await baseQuery;
  const [allRows, publishedRows, hiddenRows] = await Promise.all([
    db.select({ id: posts.id }).from(posts),
    db.select({ id: posts.id }).from(posts).where(eq(posts.status, "published")),
    db.select({ id: posts.id }).from(posts).where(eq(posts.status, "hidden")),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Campus Circle</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">校园圈管理</h1>
        <p className="mt-2 text-sm text-ink-muted">查看同学发布的笔记，隐藏违规内容或恢复误判笔记，所有处置都会写入审计日志并通知作者。</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/community"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            !status ? "border-forest-900 bg-forest-900 text-paper" : "border-forest-900/10 bg-paper text-ink-soft hover:bg-forest-50"
          }`}
        >
          <NotebookPen className="h-3.5 w-3.5" /> 全部 {allRows.length}
        </Link>
        <Link
          href="/admin/community?status=published"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            status === "published" ? "border-forest-900 bg-forest-900 text-paper" : "border-forest-900/10 bg-paper text-ink-soft hover:bg-forest-50"
          }`}
        >
          展示中 {publishedRows.length}
        </Link>
        <Link
          href="/admin/community?status=hidden"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            status === "hidden" ? "border-forest-900 bg-forest-900 text-paper" : "border-forest-900/10 bg-paper text-ink-soft hover:bg-forest-50"
          }`}
        >
          已隐藏 {hiddenRows.length}
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="surface px-6 py-14 text-center text-sm text-ink-muted">当前筛选条件下没有笔记。</div>
      ) : (
        <div className="space-y-3.5">
          {rows.map((post) => (
            <article key={post.id} className="surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={post.status === "published" ? "green" : "neutral"}>
                      {post.status === "published" ? "展示中" : "已隐藏"}
                    </Badge>
                    <Badge tone="neutral">{POST_CATEGORY_LABEL[post.category] ?? post.category}</Badge>
                    {post.listingId ? (
                      <Link
                        href={`/listings/${post.listingId}`}
                        className="rounded-full border border-forest-700/15 bg-lime-soft px-2.5 py-0.5 text-[11px] font-medium text-forest-900 underline-offset-2 hover:underline"
                      >
                        关联闲置 · {post.listingTitle}
                      </Link>
                    ) : null}
                    <span className="text-[11px] text-ink-muted">{cnDate(post.createdAt)}</span>
                  </div>

                  <Link
                    href={`/community/${post.id}`}
                    className="mt-2.5 block font-display text-base font-bold text-ink underline-offset-4 hover:underline"
                  >
                    {post.title}
                  </Link>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-ink-muted">{post.content}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-ink-muted">
                    <Link href={`/community/user/${post.authorId}`} className="inline-flex items-center gap-1.5 hover:text-forest-800">
                      <Avatar name={post.authorName} size="xs" className="h-5 w-5 text-[9px]" />
                      <span className="font-medium text-ink-soft">{post.authorName}</span>
                      <span>{post.authorEmail}</span>
                    </Link>
                    <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" /> {post.likeCount}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" /> {post.commentCount}</span>
                    <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" /> {post.viewCount}</span>
                  </div>
                </div>

                <div className="shrink-0">
                  <AdminPostActions postId={post.id} status={post.status} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}