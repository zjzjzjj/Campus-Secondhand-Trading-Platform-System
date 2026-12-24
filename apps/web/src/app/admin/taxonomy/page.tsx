import { asc, desc, eq } from "drizzle-orm";
import { History, Megaphone, ShieldBan, Tags } from "lucide-react";
import {
  announcements,
  auditLogs,
  categories,
  getDb,
  sensitiveWords,
  users,
} from "@campus/db";
import { cnDate } from "@campus/shared";
import { Badge } from "@/components/ui/badge";
import { AdminActionButton } from "@/components/admin/admin-action-button";
import { AnnouncementForm, CategoryForm, WordForm } from "@/components/admin/taxonomy-forms";

export default async function AdminTaxonomyPage() {
  const db = getDb();
  const [categoryRows, announcementRows, wordRows, logRows, adminRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(announcements).orderBy(desc(announcements.createdAt)),
    db.select().from(sensitiveWords).orderBy(desc(sensitiveWords.createdAt)),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(30),
    db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "admin")),
  ]);
  const adminNames = new Map(adminRows.map((row) => [row.id, row.name]));
  const topCategories = categoryRows.filter((category) => category.parentId === null);
  const childrenByParent = new Map<number, typeof categoryRows>();
  for (const category of categoryRows) {
    if (category.parentId !== null) {
      const list = childrenByParent.get(category.parentId) ?? [];
      list.push(category);
      childrenByParent.set(category.parentId, list);
    }
  }
  const subCategoryCount = categoryRows.length - topCategories.length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Governance</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">分类与治理</h1>
        <p className="mt-2 text-sm text-ink-muted">维护分类、公告与敏感词，所有管理员操作都会记录在审计日志中。</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Tags className="h-4.5 w-4.5 text-forest-600" /> 分类管理
            <span className="ml-auto text-[11px] font-normal text-ink-muted">
              {topCategories.length} 个大类 · {subCategoryCount} 个子分类
            </span>
          </h2>
          <div className="mt-4 space-y-3">
            {topCategories.map((top) => {
              const children = childrenByParent.get(top.id) ?? [];
              return (
                <div key={top.id} className="overflow-hidden rounded-2xl border border-forest-900/10 bg-cream/30">
                  <div className="flex items-center gap-3 bg-forest-50/60 px-3 py-2.5">
                    <span className="h-8 w-8 shrink-0 rounded-xl border border-forest-900/10" style={{ backgroundColor: top.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-ink">
                        {top.name}
                        <span className="ml-1.5 text-[10px] font-normal text-ink-muted">大类</span>
                      </p>
                      <p className="text-[10px] text-ink-muted">slug: {top.slug} · 排序 {top.sortOrder} · {children.length} 个子分类</p>
                    </div>
                    <Badge tone={top.isActive ? "green" : "neutral"}>{top.isActive ? "启用" : "停用"}</Badge>
                    <AdminActionButton
                      endpoint={`/api/admin/categories/${top.id}`}
                      method="PATCH"
                      payload={{ isActive: !top.isActive }}
                      label={top.isActive ? "停用" : "启用"}
                      successText={top.isActive ? "分类已停用" : "分类已启用"}
                      variant="ghost"
                      size="sm"
                    />
                  </div>
                  {children.length > 0 ? (
                    <div className="divide-y divide-forest-900/8 px-3 py-1 sm:pl-5">
                      {children.map((category) => (
                        <div key={category.id} className="flex items-center gap-3 py-2">
                          <span className="h-6 w-6 shrink-0 rounded-lg border border-forest-900/10" style={{ backgroundColor: category.color }} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-ink">{category.name}</p>
                            <p className="text-[10px] text-ink-muted">slug: {category.slug} · 排序 {category.sortOrder}</p>
                          </div>
                          <Badge tone={category.isActive ? "green" : "neutral"}>{category.isActive ? "启用" : "停用"}</Badge>
                          <AdminActionButton
                            endpoint={`/api/admin/categories/${category.id}`}
                            method="PATCH"
                            payload={{ isActive: !category.isActive }}
                            label={category.isActive ? "停用" : "启用"}
                            successText={category.isActive ? "分类已停用" : "分类已启用"}
                            variant="ghost"
                            size="sm"
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <CategoryForm parents={topCategories.map((category) => ({ id: category.id, name: category.name }))} />
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Megaphone className="h-4.5 w-4.5 text-forest-600" /> 集市公告
          </h2>
          <div className="mt-4 space-y-2.5">
            {announcementRows.map((item) => (
              <div key={item.id} className="rounded-2xl border border-forest-900/10 bg-cream/40 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-xs leading-5 text-ink-muted">{item.content}</p>
                  </div>
                  <Badge tone={item.isActive ? "green" : "neutral"}>{item.isActive ? "展示中" : "已下线"}</Badge>
                </div>
                <div className="mt-2 flex justify-end">
                  <AdminActionButton
                    endpoint={`/api/admin/announcements/${item.id}`}
                    method="PATCH"
                    payload={{ isActive: !item.isActive }}
                    label={item.isActive ? "下线公告" : "重新上线"}
                    successText={item.isActive ? "公告已下线" : "公告已重新上线"}
                    variant="ghost"
                    size="sm"
                  />
                </div>
              </div>
            ))}
          </div>
          <AnnouncementForm />
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <ShieldBan className="h-4.5 w-4.5 text-forest-600" /> 敏感词库
          </h2>
          <p className="mt-1.5 text-xs leading-5 text-ink-muted">发布闲置时命中会直接拦截；聊天消息命中会自动打码为星号。</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {wordRows.map((item) => (
              <span key={item.id} className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-cream/60 py-1 pl-3 pr-1 text-xs text-ink-soft">
                {item.word}
                <AdminActionButton
                  endpoint={`/api/admin/sensitive-words/${item.id}`}
                  method="DELETE"
                  label="×"
                  successText={`已移除敏感词「${item.word}」`}
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 rounded-full px-0 text-ink-muted hover:text-coral"
                />
              </span>
            ))}
          </div>
          <WordForm />
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <History className="h-4.5 w-4.5 text-forest-600" /> 审计日志
          </h2>
          <div className="mt-4 max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {logRows.map((log) => (
              <div key={log.id} className="flex gap-3 border-b border-forest-900/[0.07] pb-3 last:border-0 last:pb-0">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink">
                    {adminNames.get(log.adminId) ?? "管理员"} · {log.action}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">{log.detail || `${log.targetType} ${log.targetId}`}</p>
                </div>
                <span className="shrink-0 text-[10px] text-ink-muted">{cnDate(log.createdAt).slice(5)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}