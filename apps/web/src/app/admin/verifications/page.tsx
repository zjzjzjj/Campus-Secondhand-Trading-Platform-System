import { desc, eq } from "drizzle-orm";
import { BadgeCheck, Clock3, FileText, ShieldCheck, UserCheck } from "lucide-react";
import { campusVerifications, getDb, users } from "@campus/db";
import { cnDate } from "@campus/shared";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AdminActionButton } from "@/components/admin/admin-action-button";

export default async function AdminVerificationsPage() {
  const rows = await getDb()
    .select({
      record: campusVerifications,
      userName: users.name,
      userEmail: users.email,
      userStatus: users.status,
      currentVerification: users.verificationStatus,
    })
    .from(campusVerifications)
    .innerJoin(users, eq(campusVerifications.userId, users.id))
    .orderBy(desc(campusVerifications.createdAt))
    .limit(100);

  const pending = rows.filter((row) => row.record.status === "pending");
  const processed = rows.filter((row) => row.record.status !== "pending");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Verification</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">校园认证审核</h1>
        <p className="mt-2 text-sm text-ink-muted">核对同学填写的学校与学号，通过后账号即可发布闲置和发起面交。</p>
      </div>

      <section className="surface p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Clock3 className="h-4.5 w-4.5 text-[#b17817]" /> 待审核申请
          </h2>
          <Badge tone={pending.length > 0 ? "amber" : "neutral"}>{pending.length} 条待处理</Badge>
        </div>

        {pending.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-forest-900/15 bg-cream/50 px-4 py-10 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-forest-400" />
            <p className="mt-2 text-sm font-medium text-ink-soft">所有认证申请都已处理完</p>
            <p className="mt-1 text-xs text-ink-muted">新的申请提交后会显示在这里。</p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {pending.map(({ record, userName, userEmail, userStatus, currentVerification }) => (
              <article key={record.id} className="rounded-2xl border border-forest-900/10 bg-cream/45 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3.5">
                    <Avatar name={userName} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-ink">{userName}</h3>
                        <Badge tone="amber">审核中</Badge>
                        {userStatus === "banned" ? <Badge tone="red">账号已封禁</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">{userEmail}</p>
                      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div className="rounded-xl bg-paper px-3.5 py-2.5">
                          <span className="text-ink-muted">学校</span>
                          <p className="mt-0.5 font-semibold text-ink">{record.school}</p>
                        </div>
                        <div className="rounded-xl bg-paper px-3.5 py-2.5">
                          <span className="text-ink-muted">学号</span>
                          <p className="mt-0.5 font-mono font-semibold text-ink">{record.studentNo}</p>
                        </div>
                      </div>
                      {record.note ? (
                        <p className="mt-2.5 flex items-start gap-2 rounded-xl bg-paper px-3.5 py-2.5 text-xs leading-5 text-ink-soft">
                          <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-600" />
                          {record.note}
                        </p>
                      ) : null}
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
                        <span>提交于 {cnDate(record.createdAt)}</span>
                        {record.proofUrl ? (
                          <a href={record.proofUrl} target="_blank" rel="noreferrer" className="font-medium text-forest-700 underline underline-offset-2">
                            查看证明材料
                          </a>
                        ) : (
                          <span>未上传证明材料</span>
                        )}
                        <span>当前状态：{currentVerification}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                    <AdminActionButton
                      endpoint={`/api/admin/verifications/${record.id}`}
                      payload={{ action: "approve", note: "资料核验通过" }}
                      label="通过认证"
                      successText={`已通过 ${userName} 的校园认证`}
                      variant="lime"
                      size="sm"
                    />
                    <AdminActionButton
                      endpoint={`/api/admin/verifications/${record.id}`}
                      payload={{ action: "reject", note: "学号或学校信息不清晰，请核对后重新提交" }}
                      label="驳回申请"
                      successText={`已驳回 ${userName} 的认证申请`}
                      confirmText="确定驳回这条认证申请吗？申请人会收到通知并可以重新提交。"
                      variant="outline"
                      size="sm"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="surface p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <UserCheck className="h-4.5 w-4.5 text-forest-600" /> 处理记录
        </h2>
        {processed.length === 0 ? (
          <p className="mt-5 text-sm text-ink-muted">还没有处理记录。</p>
        ) : (
          <div className="mt-4 divide-y divide-forest-900/10">
            {processed.map(({ record, userName, userEmail }) => (
              <div key={record.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={userName} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{userName} <span className="font-normal text-ink-muted">· {userEmail}</span></p>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">{record.school} · {record.studentNo} · {record.reviewNote || "无备注"}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] text-ink-muted">{record.reviewedAt ? cnDate(record.reviewedAt) : "—"}</span>
                  <Badge tone={record.status === "approved" ? "green" : "red"}>
                    {record.status === "approved" ? <><BadgeCheck className="h-3 w-3" /> 已通过</> : "已驳回"}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}