import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Camera, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCategories } from "@/lib/listings";
import { ListingForm } from "@/components/sell/listing-form";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "发布闲置" };

export default async function SellPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-50 text-forest-700">
          <Sparkles className="h-8 w-8" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-ink">登录后发布你的闲置</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-ink-muted">
          青禾集市只面向同校同学开放。登录并完成校园认证后，就可以把闲置挂出来了。
        </p>
        <div className="mt-6 flex gap-2">
          <ButtonLink href="/login?next=%2Fsell" variant="lime" size="lg">登录</ButtonLink>
          <ButtonLink href="/register?next=%2Fsell" variant="outline" size="lg">注册账号</ButtonLink>
        </div>
      </div>
    );
  }

  if (user.role !== "admin" && user.verificationStatus !== "verified") {
    const pending = user.verificationStatus === "pending";
    const rejected = user.verificationStatus === "rejected";
    return (
      <div className="container-page py-8 sm:py-12">
        <div className="mx-auto max-w-3xl overflow-hidden rounded-[2rem] border border-forest-900/10 bg-paper shadow-card">
          <div className="paper-grid bg-lime-soft/70 px-6 py-8 sm:px-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-forest-800">
              <BadgeCheck className="h-3.5 w-3.5" /> 校园认证
            </span>
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-ink">
              {pending ? "认证正在审核中，很快就能发布" : rejected ? "认证未通过，补充资料后再试试" : "先完成校园认证，再发布第一件闲置"}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-ink-soft/80">
              {pending
                ? "管理员通常会在一个工作日内完成审核。通过后系统会发送站内通知，届时回到这里即可发布。"
                : "为了维护同学之间的信任，只有通过校园认证的账号可以发布闲置和发起面交。认证只需要填写学校和学号。"}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/me/verify" variant="primary" size="lg">
                {pending ? "查看认证进度" : "去提交校园认证"} <ArrowRight className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/listings" variant="outline" size="lg">先去逛逛闲置</ButtonLink>
            </div>
          </div>

          <div className="grid gap-4 px-6 py-8 sm:grid-cols-3 sm:px-10">
            {[
              { icon: <FileText className="h-5 w-5" />, title: "填写认证资料", desc: "学校、学号和一句补充说明，30 秒完成。" },
              { icon: <ShieldCheck className="h-5 w-5" />, title: "管理员审核", desc: "只用于校内身份核验，不会公开展示学号。" },
              { icon: <Camera className="h-5 w-5" />, title: "开始发布", desc: "上传实物图、描述成色，等待同学来问。" },
            ].map((item, index) => (
              <div key={item.title} className="rounded-2xl border border-forest-900/10 bg-cream/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-forest-700 shadow-sm">{item.icon}</span>
                  <span className="font-display text-xs font-bold text-forest-400">0{index + 1}</span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-ink">{item.title}</h3>
                <p className="mt-1 text-xs leading-5 text-ink-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-ink-muted">
          有问题？查看 <Link href="/safety" className="underline underline-offset-2">交易安全指南</Link>
        </p>
      </div>
    );
  }

  const categories = await getCategories(true);
  return (
    <div className="container-page pt-6 sm:pt-8">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-forest-600">List something</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
            <span className="text-gradient-ink">发布一件闲置</span>
          </h1>
          <p className="mt-2 text-sm text-ink-muted">把物品信息写清楚，通常比只写“出闲置”更快成交。</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-forest-900/10 bg-paper px-3.5 py-2 text-xs text-ink-soft">
          <ShieldCheck className="h-4 w-4 text-forest-600" />
          {user.name} · 已校园认证
        </div>
      </div>
      <ListingForm categories={categories} />
    </div>
  );
}