import { cn } from "@/lib/utils";

type Tone = "green" | "lime" | "amber" | "red" | "neutral" | "blue" | "purple" | "coral";

const tones: Record<Tone, string> = {
  green: "bg-forest-50 text-forest-800 border-forest-700/15",
  lime: "bg-lime-soft text-forest-900 border-forest-700/10",
  amber: "bg-[#fff2d8] text-[#80540d] border-[#e8c98a]/60",
  red: "bg-coral-soft text-[#a13820] border-[#f0b5a5]/60",
  neutral: "bg-[#eeece4] text-ink-soft border-forest-900/10",
  blue: "bg-sky-soft text-[#265364] border-[#a9d5e0]/60",
  purple: "bg-[#efeafd] text-[#523a94] border-[#cbbcf3]/60",
  coral: "bg-coral text-white border-transparent",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ConditionBadge({ condition }: { condition: string }) {
  const map: Record<string, { label: string; tone: Tone }> = {
    new: { label: "全新未拆", tone: "green" },
    like_new: { label: "几乎全新", tone: "lime" },
    good: { label: "轻微使用", tone: "blue" },
    fair: { label: "明显使用", tone: "neutral" },
  };
  const item = map[condition] ?? { label: condition, tone: "neutral" as Tone };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function VerificationBadge({ status, compact }: { status: string; compact?: boolean }) {
  if (status === "verified") {
    return (
      <Badge tone="green" className="gap-1">
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden>
          <path d="M8 1.2 9.8 2.7l2.3-.1.6 2.2 1.9 1.3-.8 2.2.8 2.2-1.9 1.3-.6 2.2-2.3-.1L8 14.8 6.2 13.3l-2.3.1-.6-2.2-1.9-1.3.8-2.2-.8-2.2 1.9-1.3.6-2.2 2.3.1L8 1.2Zm-.9 8.6 3.6-3.7-1-1-2.6 2.7-1.2-1.2-1 1 2.2 2.2Z" />
        </svg>
        已校园认证
      </Badge>
    );
  }
  if (status === "pending") return <Badge tone="amber">{compact ? "认证中" : "校园认证审核中"}</Badge>;
  if (status === "rejected") return <Badge tone="red">认证未通过</Badge>;
  return <Badge tone="neutral">未认证</Badge>;
}