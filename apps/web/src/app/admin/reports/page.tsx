import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { Flag, MessageSquareText, NotebookPen, PackageSearch, UserRound } from "lucide-react";
import { getDb, listings, messages, postComments, posts, reports, users } from "@campus/db";
import { REPORT_REASON_LABEL, cnDate } from "@campus/shared";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ReportActions } from "@/components/admin/report-actions";

export default async function AdminReportsPage() {
  const db = getDb();
  const reportRows = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(100);
  const listingIds = Array.from(new Set(reportRows.filter((r) => r.targetType === "listing").map((r) => r.targetId)));
  const messageIds = reportRows.filter((r) => r.targetType === "message").map((r) => r.targetId);
  const postIds = Array.from(new Set(reportRows.filter((r) => r.targetType === "post").map((r) => r.targetId)));
  const commentIds = Array.from(new Set(reportRows.filter((r) => r.targetType === "comment").map((r) => r.targetId)));

  const [listingRows, messageRows, postRows, commentRows] = await Promise.all([
    listingIds.length ? db.select({ id: listings.id, title: listings.title, sellerId: listings.sellerId, status: listings.status }).from(listings).where(inArray(listings.id, listingIds)) : Promise.resolve([]),
    messageIds.length ? db.select({ id: messages.id, content: messages.content, senderId: messages.senderId }).from(messages).where(inArray(messages.id, messageIds)) : Promise.resolve([]),
    postIds.length ? db.select({ id: posts.id, title: posts.title, content: posts.content, authorId: posts.authorId, status: posts.status }).from(posts).where(inArray(posts.id, postIds)) : Promise.resolve([]),
    commentIds.length ? db.select({ id: postComments.id, content: postComments.content, authorId: postComments.authorId, postId: postComments.postId, status: postComments.status }).from(postComments).where(inArray(postComments.id, commentIds)) : Promise.resolve([]),
  ]);

  const userIds = Array.from(
    new Set([
      ...reportRows.map((r) => r.reporterId),
      ...reportRows.filter((r) => r.targetType === "user").map((r) => r.targetId),
      ...listingRows.map((l) => l.sellerId),
      ...postRows.map((p) => p.authorId),
      ...commentRows.map((c) => c.authorId),
    ]),
  );
  const userRows = userIds.length
    ? await db
        .select({ id: users.id, name: users.name, email: users.email, status: users.status })
        .from(users)
        .where(inArray(users.id, userIds))
    : [];
  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const listingMap = new Map(listingRows.map((l) => [l.id, l]));
  const messageMap = new Map(messageRows.map((m) => [m.id, m]));
  const postMap = new Map(postRows.map((p) => [p.id, p]));
  const commentMap = new Map(commentRows.map((c) => [c.id, c]));

  const sorted = [...reportRows].sort((a, b) => {
    const rank = (status: string) => (status === "open" ? 0 : 1);
    return rank(a.status) - rank(b.status) || b.createdAt.getTime() - a.createdAt.getTime();
  });
  const openCount = sorted.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Reports</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">举报处理</h1>
        <p className="mt-2 text-sm text-ink-muted">核实同学提交的举报，对违规商品和账号做出处置，并通知举报人。</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8c98a] bg-[#fff6e3] px-3 py-1.5 text-xs font-semibold text-[#80540d]">
          <Flag className="h-3.5 w-3.5" /> 待处理 {openCount} 条
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-paper px-3 py-1.5 text-xs text-ink-soft">
          全部记录 {sorted.length} 条
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="surface px-6 py-14 text-center text-sm text-ink-muted">还没有举报记录。</div>
      ) : (
        <div className="space-y-4">
          {sorted.map((report) => {
            const reporter = userMap.get(report.reporterId);
            const targetListing = report.targetType === "listing" ? listingMap.get(report.targetId) : undefined;
            const targetPost = report.targetType === "post" ? postMap.get(report.targetId) : undefined;
            const targetComment = report.targetType === "comment" ? commentMap.get(report.targetId) : undefined;
            const targetUser =
              report.targetType === "user"
                ? userMap.get(report.targetId)
                : targetListing
                  ? userMap.get(targetListing.sellerId)
                  : targetPost
                    ? userMap.get(targetPost.authorId)
                    : targetComment
                      ? userMap.get(targetComment.authorId)
                      : undefined;
            const targetMessage = report.targetType === "message" ? messageMap.get(report.targetId) : undefined;
            return (
              <article key={report.id} className="surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={report.status === "open" ? "red" : report.status === "resolved" ? "green" : "neutral"}>
                      {report.status === "open" ? "待处理" : report.status === "resolved" ? "已处置" : "已驳回"}
                    </Badge>
                    <Badge tone="neutral">{REPORT_REASON_LABEL[report.reason] ?? report.reason}</Badge>
                    <span className="text-[11px] text-ink-muted">{cnDate(report.createdAt)}</span>
                  </div>
                  <span className="text-[11px] text-ink-muted">编号 {report.id.slice(0, 8)}</span>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_290px]">
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-forest-900/10 bg-cream/50 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                        {report.targetType === "listing" ? (
                          <PackageSearch className="h-3.5 w-3.5 text-forest-600" />
                        ) : report.targetType === "user" ? (
                          <UserRound className="h-3.5 w-3.5 text-forest-600" />
                        ) : report.targetType === "post" || report.targetType === "comment" ? (
                          <NotebookPen className="h-3.5 w-3.5 text-forest-600" />
                        ) : (
                          <MessageSquareText className="h-3.5 w-3.5 text-forest-600" />
                        )}
                        被举报对象
                      </p>
                      {report.targetType === "listing" && targetListing ? (
                        <div className="mt-2">
                          <Link href={`/listings/${targetListing.id}`} className="text-sm font-bold text-ink underline-offset-2 hover:underline">{targetListing.title}</Link>
                          <p className="mt-1 text-xs text-ink-muted">卖家：{targetUser?.name ?? "—"}（{targetUser?.email ?? "—"}） · 当前状态：{targetListing.status}</p>
                        </div>
                      ) : report.targetType === "post" && targetPost ? (
                        <div className="mt-2">
                          <Link href={`/community/${targetPost.id}`} className="text-sm font-bold text-ink underline-offset-2 hover:underline">{targetPost.title}</Link>
                          <p className="mt-1 line-clamp-2 rounded-xl bg-paper px-3 py-2 text-xs leading-5 text-ink-soft">{targetPost.content}</p>
                          <p className="mt-1 text-xs text-ink-muted">作者：{targetUser?.name ?? "—"}（{targetUser?.email ?? "—"}） · 当前状态：{targetPost.status === "published" ? "展示中" : "已隐藏"}</p>
                        </div>
                      ) : report.targetType === "comment" && targetComment ? (
                        <div className="mt-2">
                          <p className="rounded-xl bg-paper px-3 py-2 text-xs leading-5 text-ink-soft">“{targetComment.content}”</p>
                          <p className="mt-1 text-xs text-ink-muted">评论作者：{targetUser?.name ?? "—"}（{targetUser?.email ?? "—"}） · 所属笔记编号 {targetComment.postId.slice(0, 8)} · 当前状态：{targetComment.status === "visible" ? "展示中" : "已隐藏"}</p>
                        </div>
                      ) : report.targetType === "user" && targetUser ? (
                        <p className="mt-2 text-sm font-semibold text-ink">{targetUser.name} <span className="font-normal text-ink-muted">（{targetUser.email}）</span></p>
                      ) : report.targetType === "message" && targetMessage ? (
                        <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-xs leading-5 text-ink-soft">“{targetMessage.content}”</p>
                      ) : (
                        <p className="mt-2 text-xs text-ink-muted">对象已不存在（{report.targetId}）</p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-forest-900/10 bg-white p-3.5">
                      <p className="text-xs font-semibold text-ink">举报说明</p>
                      <p className="mt-1.5 text-sm leading-6 text-ink-soft">{report.detail || "举报人未填写补充说明。"}</p>
                      <div className="mt-2.5 flex items-center gap-2 border-t border-forest-900/10 pt-2.5 text-xs text-ink-muted">
                        <Avatar name={reporter?.name ?? "同学"} size="xs" />
                        举报人：{reporter?.name ?? "—"}（{reporter?.email ?? "—"}）
                      </div>
                    </div>

                    {report.status !== "open" ? (
                      <div className="rounded-2xl bg-forest-50/70 px-3.5 py-3 text-xs leading-5 text-ink-soft">
                        <span className="font-semibold text-forest-800">处理结果：</span>{report.resolution || "无备注"}
                        <span className="mx-1.5">·</span>{report.handledAt ? cnDate(report.handledAt) : "—"}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-col justify-start">
                    {report.status === "open" ? (
                      <ReportActions reportId={report.id} targetType={report.targetType} />
                    ) : (
                      <div className="rounded-2xl border border-forest-900/10 bg-cream/50 p-4 text-center text-xs text-ink-muted">
                        该举报已处理完成，处置记录已写入审计日志。
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}