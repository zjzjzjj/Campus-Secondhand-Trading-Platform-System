import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { campusVerifications, getDb, meetupOrders, reports } from "@campus/db";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { UserMenu } from "@/components/site/user-menu";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const db = getDb();
  const [pendingRows, openReportRows, disputeRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(campusVerifications)
      .where(eq(campusVerifications.status, "pending")),
    db.select({ count: sql<number>`count(*)` }).from(reports).where(eq(reports.status, "open")),
    db.select({ count: sql<number>`count(*)` }).from(meetupOrders).where(eq(meetupOrders.status, "disputed")),
  ]);
  const pendingVerifications = Number(pendingRows[0]?.count ?? 0);
  const openReports = Number(openReportRows[0]?.count ?? 0);

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-40 border-b border-forest-900/10 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-900 text-lime">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <span>
              <span className="block font-display text-base font-extrabold leading-none text-ink">青禾集市</span>
              <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">Admin Console</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" className="hidden items-center gap-1.5 rounded-full border border-forest-900/10 px-3.5 py-1.5 text-xs font-medium text-ink-soft transition hover:border-forest-600 sm:inline-flex">
              <ArrowLeft className="h-3.5 w-3.5" /> 返回集市
            </Link>
            <UserMenu
              user={{
                id: admin.id,
                name: admin.name,
                email: admin.email,
                role: admin.role,
                verificationStatus: admin.verificationStatus,
                avatarUrl: admin.avatarUrl,
              }}
            />
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:gap-6 lg:py-7">
        <aside className="min-w-0 lg:w-56 lg:shrink-0">
          <div className="overflow-hidden rounded-3xl bg-forest-950 p-3 shadow-soft lg:sticky lg:top-24">
            <p className="hidden px-3 pb-2 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-forest-100/45 lg:block">
              运营工作台
            </p>
            <AdminNav disputes={Number(disputeRows[0]?.count ?? 0)} pendingVerifications={pendingVerifications} openReports={openReports} />
            <div className="mt-3 hidden rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-[11px] leading-5 text-forest-50/65 lg:block">
              当前登录：{admin.name}
              <br />
              所有处置操作都会写入审计日志。
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}