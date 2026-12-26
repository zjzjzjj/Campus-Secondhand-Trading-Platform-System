import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Eye,
  Handshake,
  KeyRound,
  MapPin,
  MessageCircleMore,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "交易安全指南" };

const rules = [
  {
    icon: <MapPin className="h-5 w-5" />,
    title: "约在公共区域见面",
    desc: "优先选择图书馆、食堂、学生活动中心等有监控和同学来往的地点，避免独自前往偏僻区域或校外陌生地点。",
  },
  {
    icon: <Eye className="h-5 w-5" />,
    title: "当场验货再确认",
    desc: "电子产品现场开机检查屏幕、电池和配件；教材翻看缺页和笔记；运动用品检查结构是否完好。余额购买也建议和卖家约定公共区域交付，确认收到且无误后再确认收货。",
  },
  {
    icon: <KeyRound className="h-5 w-5" />,
    title: "确认无误再完成交易",
    desc: "面交由买家出示 6 位交接码、卖家核验后完成；余额购买在收到物品后由买家点击「确认收货」。未验货或未收到物品前不要完成确认。",
  },
  {
    icon: <MessageCircleMore className="h-5 w-5" />,
    title: "沟通与约定留在站内",
    desc: "所有聊天记录都与订单和商品绑定。遇到要求加好友私聊、点击陌生链接或扫码付款的情况，请立即停止并举报。",
  },
];

export default function SafetyPage() {
  return (
    <div className="container-page pt-6 sm:pt-10">
      <div className="overflow-hidden rounded-[2rem] bg-forest-900 text-paper shadow-lift">
        <div className="paper-grid relative px-6 py-10 sm:px-10 sm:py-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-lime">
            <ShieldCheck className="h-4 w-4" /> 青禾集市安全指南
          </span>
          <h1 className="mt-5 max-w-2xl font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            线下当面交付，
            <br />
            把安心放在第一位。
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-7 text-forest-50/75">
            集市支持余额直购与面交预约，充值和提现仅作演示，不接入真实支付。余额购买支付成功后商品立即锁定。卖家确认前可直接退款，确认后款项冻结，退款需经卖家或客服同意。买家确认收货后卖家到账，请双方通过站内消息协商线下交付，收到物品确认无误后由买家确认收货。
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {rules.map((rule, index) => (
          <section key={rule.title} className="surface p-6">
            <div className="flex items-center justify-between">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest-50 text-forest-700">{rule.icon}</span>
              <span className="font-display text-sm font-extrabold text-forest-300">0{index + 1}</span>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-ink">{rule.title}</h2>
            <p className="mt-2 text-sm leading-7 text-ink-muted">{rule.desc}</p>
          </section>
        ))}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-[#e8c98a]/60 bg-[#fff9ed] p-6 sm:p-7">
          <div className="flex items-center gap-2 text-base font-bold text-ink">
            <AlertTriangle className="h-5 w-5 text-[#b17817]" /> 遇到这些情况，请立刻停止交易
          </div>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-ink-soft">
            <li>· 对方要求先付定金、保证金、运费，或发来陌生收款码、链接。</li>
            <li>· 商品价格明显低于市场价，且描述含糊、催促你尽快付款。</li>
            <li>· 对方引导你离开集市沟通，声称“平台有手续费”“私下更便宜”。</li>
            <li>· 见面地点临时改到偏僻区域，或要求你独自前往校外。</li>
            <li>· 对方要求借用你的账号、学生证或校园卡办理任何业务。</li>
          </ul>
          <p className="mt-4 rounded-2xl bg-white/75 px-4 py-3 text-xs leading-5 text-ink-muted">
            在商品页点击「举报这条闲置」，或在聊天中保留记录并联系管理员，我们会尽快核实处理。
          </p>
        </section>

        <section className="surface p-6 sm:p-7">
          <div className="flex items-center gap-2 text-base font-bold text-ink">
            <Handshake className="h-5 w-5 text-forest-600" /> 一次标准的面交流程
          </div>
          <ol className="mt-4 space-y-4">
            {[
              { icon: <CalendarClock className="h-4 w-4" />, title: "提前约定", text: "在聊天里确认时间、地点和物品状态，卖家确认后订单才会生效。" },
              { icon: <Smartphone className="h-4 w-4" />, title: "到场验货", text: "按约定时间到达公共区域，当面检查物品与描述是否一致。" },
              { icon: <KeyRound className="h-4 w-4" />, title: "核验完成", text: "确认无误后买家出示交接码，卖家输入核验，商品自动标记已售。" },
            ].map((item, index) => (
              <li key={item.title} className="flex gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest-50 font-display text-xs font-bold text-forest-700">
                  {index + 1}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">{item.icon}{item.title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-muted">{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <ButtonLink href="/listings" variant="lime" size="md" className="mt-6 w-full">
            去逛逛闲置 <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </section>
      </div>

      <p className="mt-8 text-center text-xs text-ink-muted">
        需要帮助？查看 <Link href="/me" className="underline underline-offset-2">个人主页</Link> 或联系集市管理员。
      </p>
    </div>
  );
}