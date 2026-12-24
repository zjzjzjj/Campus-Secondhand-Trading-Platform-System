import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { BadgeCheck, Clock3, FileText, ShieldCheck } from "lucide-react";
import { campusVerifications, getDb } from "@campus/db";
import { cnDate } from "@campus/shared";
import { requireUser } from "@/lib/auth";
import { VerificationForm } from "@/components/me/verification-form";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "校园认证" };

export default async function VerifyPage() {
  const user = await requireUser("/me/verify");
  const records = await getDb()
    .select()
    .from(campusVerifications)
    .where(eq(campusVerifications.userId, user.id))
    .orderBy(desc(campusVerifications.createdAt))
    .limit(1);
  const latest = records[0];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
      <div className="surface p-5 sm:p-7">
        {user.verificationStatus === "verified" ? (
          <div>
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest-50 text-forest-700">
              <BadgeCheck className="h-7 w-7" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">你已完成校园认证</h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              现在可以发布闲置、发起面交和参与评价。认证标识会展示在你的商品和卖家名片上。
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-forest-50/70 p-4">
                <p className="text-xs text-ink-muted">学校</p>
                <p className="mt-1 text-sm font-semibold text-ink">{user.school || "青禾大学"}</p>
              </div>
              <div className="rounded-2xl bg-forest-50/70 p-4">
                <p className="text-xs text-ink-muted">学号（仅自己和管理员可见）</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink">{user.studentNo || "—"}</p>
              </div>
            </div>
            {latest ? (
              <p className="mt-5 text-xs text-ink-muted">审核通过时间：{latest.reviewedAt ? cnDate(latest.reviewedAt) : "—"}{latest.reviewNote ? ` · ${latest.reviewNote}` : ""}</p>
            ) : null}
          </div>
        ) : user.verificationStatus === "pending" ? (
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#fff2d8] text-[#9b6a17]">
                <Clock3 className="h-7 w-7" />
              </span>
              <Badge tone="amber">审核中</Badge>
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold text-ink">认证资料已提交，正在审核</h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              管理员会核对你填写的学校和学号。演示环境中可以使用管理员账号登录后台，在「认证审核」里通过这条申请。
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-forest-50/70 p-4">
                <p className="text-xs text-ink-muted">学校</p>
                <p className="mt-1 text-sm font-semibold text-ink">{latest?.school ?? user.school ?? "青禾大学"}</p>
              </div>
              <div className="rounded-2xl bg-forest-50/70 p-4">
                <p className="text-xs text-ink-muted">学号</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink">{latest?.studentNo ?? user.studentNo ?? "—"}</p>
              </div>
            </div>
            {latest?.note ? <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-xs leading-5 text-ink-muted">补充说明：{latest.note}</p> : null}
            <p className="mt-4 text-xs text-ink-muted">提交时间：{latest ? cnDate(latest.createdAt) : "—"}</p>
          </div>
        ) : (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">Campus verification</p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold text-ink">完成校园认证</h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              只需填写学校和学号，管理员审核通过后即可发布闲置、发起面交。演示环境不需要上传真实证件。
            </p>
            <div className="mt-6">
              <VerificationForm
                defaultSchool={latest?.school ?? user.school ?? undefined}
                defaultStudentNo={latest?.studentNo ?? user.studentNo ?? undefined}
                defaultNote={latest?.note ?? undefined}
                defaultProofUrl={latest?.proofUrl}
                rejectedNote={user.verificationStatus === "rejected" ? latest?.reviewNote : null}
              />
            </div>
          </div>
        )}
      </div>

      <aside className="space-y-4">
        <div className="rounded-3xl border border-forest-900/10 bg-lime-soft/80 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-forest-900">
            <ShieldCheck className="h-4 w-4" /> 为什么要做校园认证？
          </div>
          <ul className="mt-3 space-y-2.5 text-xs leading-5 text-forest-900/75">
            <li>· 让买家知道卖家是同校同学，交易更安心。</li>
            <li>· 减少校外广告和虚假信息，维护集市氛围。</li>
            <li>· 认证账号才能发布商品和发起面交，降低放鸽子概率。</li>
          </ul>
        </div>
        <div className="surface p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <FileText className="h-4 w-4 text-forest-600" /> 信息如何保存？
          </div>
          <p className="mt-2.5 text-xs leading-5 text-ink-muted">
            学号只有你本人和管理员可见，不会出现在商品页或聊天中。公开页面只展示昵称、头像和「已校园认证」标识。
          </p>
        </div>
      </aside>
    </div>
  );
}