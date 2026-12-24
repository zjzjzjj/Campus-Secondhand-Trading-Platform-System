import { desc } from "drizzle-orm";
import { ShieldAlert, UserCheck, UsersRound } from "lucide-react";
import { getDb, users } from "@campus/db";
import { VERIFICATION_LABEL, cnDate } from "@campus/shared";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AdminActionButton } from "@/components/admin/admin-action-button";

export default async function AdminUsersPage() {
  const rows = await getDb().select().from(users).orderBy(desc(users.createdAt)).limit(200);
  const students = rows.filter((user) => user.role === "student");
  const banned = students.filter((user) => user.status === "banned");

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Users</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">用户管理</h1>
          <p className="mt-2 text-sm text-ink-muted">查看注册同学与认证状态，对严重违规账号进行封禁或解封。</p>
        </div>
        <div className="flex gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-paper px-3 py-1.5 text-xs text-ink-soft">
            <UsersRound className="h-3.5 w-3.5" /> 学生 {students.length} 人
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-paper px-3 py-1.5 text-xs text-ink-soft">
            <ShieldAlert className="h-3.5 w-3.5 text-coral" /> 已封禁 {banned.length} 人
          </span>
        </div>
      </div>

      <div className="surface overflow-hidden">
        <div className="hidden grid-cols-[1.4fr_0.7fr_0.8fr_0.7fr_0.8fr_auto] gap-3 border-b border-forest-900/10 bg-cream/50 px-5 py-3 text-[11px] font-semibold text-ink-muted lg:grid">
          <span>用户</span><span>校园认证</span><span>学校 / 学号</span><span>信用分</span><span>账号状态</span><span className="text-right">操作</span>
        </div>
        <div className="divide-y divide-forest-900/10">
          {rows.map((user) => (
            <div key={user.id} className="grid gap-3 px-4 py-4 lg:grid-cols-[1.4fr_0.7fr_0.8fr_0.7fr_0.8fr_auto] lg:items-center lg:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                    {user.name}
                    {user.role === "admin" ? <Badge tone="purple">管理员</Badge> : null}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">{user.email}</p>
                </div>
              </div>
              <div>
                <Badge tone={user.verificationStatus === "verified" ? "green" : user.verificationStatus === "pending" ? "amber" : user.verificationStatus === "rejected" ? "red" : "neutral"}>
                  {VERIFICATION_LABEL[user.verificationStatus] ?? user.verificationStatus}
                </Badge>
              </div>
              <div className="text-xs text-ink-soft">
                <p>{user.school || "—"}</p>
                <p className="mt-0.5 font-mono text-ink-muted">{user.studentNo || "未填写学号"}</p>
              </div>
              <div className="font-display text-base font-extrabold text-forest-900">{user.creditScore}</div>
              <div>
                {user.status === "banned" ? (
                  <div>
                    <Badge tone="red">已封禁</Badge>
                    <p className="mt-1 line-clamp-1 text-[10px] text-ink-muted">{user.bannedReason || "违反集市规范"}</p>
                  </div>
                ) : (
                  <Badge tone="green">正常</Badge>
                )}
                <p className="mt-1 text-[10px] text-ink-muted">{cnDate(user.createdAt).slice(0, 10)} 注册</p>
              </div>
              <div className="flex justify-start gap-2 lg:justify-end">
                {user.role === "student" ? (
                  user.status === "banned" ? (
                    <AdminActionButton
                      endpoint={`/api/admin/users/${user.id}`}
                      payload={{ action: "unban", note: "管理员核实后解除封禁" }}
                      label="解除封禁"
                      successText={`已解除 ${user.name} 的封禁`}
                      variant="outline"
                      size="sm"
                    />
                  ) : (
                    <AdminActionButton
                      endpoint={`/api/admin/users/${user.id}`}
                      payload={{ action: "ban", note: "多次违规或严重违反校园集市规范" }}
                      label="封禁账号"
                      successText={`已封禁 ${user.name}`}
                      confirmText={`确定封禁 ${user.name} 吗？封禁后该账号无法登录、发布或发送消息。`}
                      variant="outline"
                      size="sm"
                    />
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted"><UserCheck className="h-3.5 w-3.5" /> 受保护</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}