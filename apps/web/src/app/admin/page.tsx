import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  PackageSearch,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import {
  auditLogs,
  campusVerifications,
  getDb,
  listings,
  meetupOrders,
  reports,
  users,
} from "@campus/db";
import { cnDate, REPORT_REASONS } from "@campus/shared";
import { Badge } from "@/components/ui/badge";

export default async function AdminDashboardPage() {
  const db = getDb();
  const [
    userRows,
    verifiedRows,
    listingRows,
    orderRows,
    pendingVerificationsRows,
    openReportsRows,
    logs,
    recentReports,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(users),
    db.select({ count: sql<number>`count(*)` }).from(users).where(eq(users.verificationStatus, "verified")),
    db.select({ status: listings.status, count: sql<number>`count(*)` }).from(listings).groupBy(listings.status),
    db.select({ status: meetupOrders.status, count: sql<number>`count(*)` }).from(meetupOrders).groupBy(meetupOrders.status),
    db.select({ count: sql<number>`count(*)` }).from(campusVerifications).where(eq(campusVerifications.status, "pending")),
    db.select({ count: sql<number>`count(*)` }).from(reports).where(eq(reports.status, "open")),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
    db.select().from(reports).where(eq(reports.status, "open")).orderBy(desc(reports.createdAt)).limit(4),
  ]);

  const totalUsers = Number(userRows[0]?.count ?? 0);
  const verifiedUsers = Number(verifiedRows[0]?.count ?? 0);
  const listingCounts = Object.fromEntries(listingRows.map((row) => [row.status, Number(row.count)]));
  const orderCounts = Object.fromEntries(orderRows.map((row) => [row.status, Number(row.count)]));
  const totalListings = Object.values(listingCounts).reduce((sum, value) => sum + value, 0);
  const totalOrders = Object.values(orderCounts).reduce((sum, value) => sum + value, 0);
  const pendingVerifications = Number(pendingVerificationsRows[0]?.count ?? 0);
  const openReports = Number(openReportsRows[0]?.count ?? 0);

  const statCards = [
    { label: "注册用户", value: totalUsers, sub: `${verifiedUsers} 人已校园认证`, icon: <UsersRound className="h-5 w-5" />, tone: "bg-forest-50 text-forest-800", href: "/admin/users" },
    { label: "闲置总数", value: totalListings, sub: `${listingCounts.active ?? 0} 件在售 · ${listingCounts.sold ?? 0} 件已售`, icon: <PackageSearch className="h-5 w-5" />, tone: "bg-[#fff2d8] text-[#9b6a17]", href: "/admin/listings" },
    { label: "交易订单", value: totalOrders, sub: `${(orderCounts.paid ?? 0) + (orderCounts.frozen ?? 0)} 单待收货 · ${orderCounts.completed ?? 0} 单已完成`, icon: <CheckCircle2 className="h-5 w-5" />, tone: "bg-sky-soft text-[#265364]", href: "/admin/listings" },
    { label: "待办事项", value: pendingVerifications + openReports + (orderCounts.disputed ?? 0), sub: `${pendingVerifications} 认证 · ${openReports} 举报 · ${orderCounts.disputed ?? 0} 退款`, icon: <ShieldCheck className="h-5 w-5" />, tone: "bg-coral-soft text-[#b34930]", href: orderCounts.disputed ? "/admin/refunds" : pendingVerifications > 0 ? "/admin/verifications" : "/admin/reports" },
  ];

  const listingBars = [
    { label: "在售", value: listingCounts.active ?? 0, color: "bg-forest-600" },
    { label: "已预约", value: listingCounts.reserved ?? 0, color: "bg-[#d8a13d]" },
    { label: "已卖出", value: listingCounts.sold ?? 0, color: "bg-forest-300" },
    { label: "草稿", value: listingCounts.draft ?? 0, color: "bg-[#9bb8c5]" },
    { label: "已下架", value: listingCounts.removed ?? 0, color: "bg-coral" },
  ];
  const maxListing = Math.max(1, ...listingBars.map((item) => item.value));

  const orderBars = [
    { label: "待卖家确认", value: (orderCounts.pending_seller ?? 0) + (orderCounts.balance_pending ?? 0), color: "bg-[#d8a13d]" },
    { label: "待面交", value: orderCounts.confirmed ?? 0, color: "bg-forest-600" },
    { label: "待收货", value: (orderCounts.paid ?? 0) + (orderCounts.frozen ?? 0), color: "bg-[#4f9c7b]" },
    { label: "已完成", value: orderCounts.completed ?? 0, color: "bg-forest-300" },
    { label: "退款协商中", value: (orderCounts.refund_pending ?? 0) + (orderCounts.refund_rejected ?? 0) + (orderCounts.disputed ?? 0), color: "bg-[#d8a13d]" },
    { label: "已退款", value: orderCounts.refunded ?? 0, color: "bg-[#c9c4b5]" },
    { label: "已取消/超时", value: (orderCounts.cancelled ?? 0) + (orderCounts.expired ?? 0), color: "bg-[#c9c4b5]" },
  ];
  const maxOrder = Math.max(1, ...orderBars.map((item) => item.value));

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Overview</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">数据概览</h1>
          <p className="mt-2 text-sm text-ink-muted">查看交易进度，处理认证、举报与退款争议。</p>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-forest-900/10 bg-paper px-3.5 py-2 text-xs text-ink-soft sm:inline-flex">
          <Sparkles className="h-3.5 w-3.5 text-forest-600" />
          演示数据
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statCards.map((card) => (
          <Link key={card.label} href={card.href} className="group rounded-3xl border border-forest-900/10 bg-paper p-4 shadow-card transition hover:-translate-y-0.5 hover:border-forest-600/30">
            <div className="flex items-center justify-between">
              <span className={`grid h-10 w-10 place-items-center rounded-2xl ${card.tone}`}>{card.icon}</span>
              <ArrowUpRight className="h-4 w-4 text-ink-muted transition group-hover:text-forest-700" />
            </div>
            <p className="mt-4 font-display text-3xl font-extrabold text-ink">{card.value}</p>
            <p className="mt-0.5 text-sm font-semibold text-ink-soft">{card.label}</p>
            <p className="mt-1 text-[11px] leading-4 text-ink-muted">{card.sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">闲置状态分布</h2>
              <p className="mt-0.5 text-xs text-ink-muted">共 {totalListings} 件闲置</p>
            </div>
            <Link href="/admin/listings" className="text-xs font-medium text-forest-700 hover:text-forest-900">商品管理 →</Link>
          </div>
          <div className="mt-5 space-y-3.5">
            {listingBars.map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-xs text-ink-soft">{item.label}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-forest-50">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.max(4, (item.value / maxListing) * 100)}%` }} />
                </div>
                <span className="w-8 shrink-0 text-right font-display text-sm font-bold text-ink">{item.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">订单流转</h2>
              <p className="mt-0.5 text-xs text-ink-muted">共 {totalOrders} 笔交易订单（含余额直购与面交预约）</p>
            </div>
            <span className="rounded-full bg-forest-50 px-2.5 py-1 text-[11px] font-medium text-forest-700">
              完成率 {totalOrders ? Math.round(((orderCounts.completed ?? 0) / totalOrders) * 100) : 0}%
            </span>
          </div>
          <div className="mt-5 space-y-3.5">
            {orderBars.map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-xs text-ink-soft">{item.label}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-forest-50">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.max(4, (item.value / maxOrder) * 100)}%` }} />
                </div>
                <span className="w-8 shrink-0 text-right font-display text-sm font-bold text-ink">{item.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">待处理举报</h2>
            <Link href="/admin/reports" className="text-xs font-medium text-forest-700 hover:text-forest-900">全部举报 →</Link>
          </div>
          {recentReports.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-forest-50/60 px-4 py-8 text-center text-sm text-ink-muted">当前没有待处理的举报，集市很安静。</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {recentReports.map((report) => (
                <Link key={report.id} href="/admin/reports" className="flex items-center gap-3 rounded-2xl border border-forest-900/10 bg-cream/50 px-3.5 py-3 transition hover:border-forest-500">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-coral-soft text-coral"><Flag className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{report.detail || `举报${reportTargetLabel(report.targetType)}：${reportReasonLabel(report.reason)}`}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{reportTargetLabel(report.targetType)} · {reportReasonLabel(report.reason)} · {new Date(report.createdAt).toLocaleString("zh-CN")}</p>
                  </div>
                  <Badge tone="red">待处理</Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">最近管理操作</h2>
            <Link href="/admin/taxonomy" className="text-xs font-medium text-forest-700 hover:text-forest-900">审计日志 →</Link>
          </div>
          {logs.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">暂无操作记录。</p>
          ) : (
            <div className="mt-4 space-y-3">
              {logs.slice(0, 6).map((log) => (
                <div key={log.id} className="flex items-start gap-3">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-forest-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink">{actionLabel(log.action)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">{log.detail || `${log.targetType} ${log.targetId}`}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-ink-muted">{cnDate(log.createdAt).slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link href="/admin/verifications" className="flex items-center gap-3 rounded-2xl border border-forest-900/10 bg-paper px-4 py-4 transition hover:border-forest-500">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff2d8] text-[#9b6a17]"><ClipboardCheck className="h-5 w-5" /></span>
          <div><p className="text-sm font-semibold text-ink">认证审核</p><p className="text-xs text-ink-muted">{pendingVerifications} 条待处理</p></div>
        </Link>
        <Link href="/admin/listings" className="flex items-center gap-3 rounded-2xl border border-forest-900/10 bg-paper px-4 py-4 transition hover:border-forest-500">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700"><PackageSearch className="h-5 w-5" /></span>
          <div><p className="text-sm font-semibold text-ink">商品巡查</p><p className="text-xs text-ink-muted">查看并下架违规闲置</p></div>
        </Link>
        <Link href="/admin/taxonomy" className="flex items-center gap-3 rounded-2xl border border-forest-900/10 bg-paper px-4 py-4 transition hover:border-forest-500">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-soft text-[#265364]"><Sparkles className="h-5 w-5" /></span>
          <div><p className="text-sm font-semibold text-ink">分类与公告</p><p className="text-xs text-ink-muted">维护集市基础配置</p></div>
        </Link>
      </div>
    </div>
  );
}

function actionLabel(action: string) {
  const map: Record<string, string> = {
    approve_verification: "通过校园认证",
    reject_verification: "驳回校园认证",
    remove_listing: "下架违规商品",
    restore_listing: "恢复商品上架",
    report_takedown: "举报成立 · 下架商品",
    report_ban: "举报成立 · 封禁账号",
    report_dismiss: "驳回举报",
    dismiss_report: "驳回举报",
    ban_user: "封禁用户",
    unban_user: "解除封禁",
  };
  return map[action] ?? action;
}

function reportTargetLabel(targetType: string) {
  return ({ listing: "商品", user: "用户", message: "消息" } as Record<string, string>)[targetType] ?? targetType;
}

function reportReasonLabel(reason: string) {
  return REPORT_REASONS.find((item) => item.value === reason)?.label ?? reason;
}