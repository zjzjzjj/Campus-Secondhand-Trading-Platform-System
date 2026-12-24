import type { Metadata } from "next";
import { MessageCircleMore, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "消息" };

export default function MessagesIndexPage() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(216,242,139,0.16),transparent_60%)] px-6 text-center">
      <div className="relative">
        <span className="grid h-20 w-20 place-items-center rounded-[1.75rem] bg-forest-800 text-lime shadow-lift">
          <MessageCircleMore className="h-9 w-9" />
        </span>
        <span className="absolute -right-3 -top-2 grid h-8 w-8 place-items-center rounded-full bg-lime text-forest-900 shadow-soft">
          <Sparkles className="h-4 w-4" />
        </span>
      </div>
      <h2 className="mt-6 font-display text-2xl font-extrabold text-ink">选一个会话，继续聊聊</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
        所有会话都和具体闲置绑定。从左侧点开一个会话，就可以和卖家确认成色、配件，再约时间地点当面交接。
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/listings" variant="lime" size="md">去逛闲置</ButtonLink>
        <ButtonLink href="/orders" variant="outline" size="md">查看交易订单</ButtonLink>
      </div>
      <div className="mt-8 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <ShieldCheck className="h-3.5 w-3.5 text-forest-600" />
        新消息会实时同步，请放心在站内沟通
      </div>
    </div>
  );
}