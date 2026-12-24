import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { getDb, notifications } from "@campus/db";
import { requireUser } from "@/lib/auth";
import { NotificationsPanel } from "@/components/notifications/notifications-panel";

export const metadata: Metadata = { title: "通知" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const rows = await getDb()
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  return (
    <div className="container-page max-w-3xl pt-6 sm:pt-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Notifications</p>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">通知中心</h1>
      <p className="mt-2 text-sm text-ink-muted">面交进展、校园认证、评价、校园圈互动和系统消息都会汇总在这里。</p>
      <NotificationsPanel
        initialItems={rows.map((row) => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          link: row.link,
          readAt: row.readAt ? row.readAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}