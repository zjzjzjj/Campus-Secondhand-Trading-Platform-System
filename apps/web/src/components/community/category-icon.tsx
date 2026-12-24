import { BookOpen, Briefcase, Coffee, Tag, UsersRound } from "lucide-react";
import type { PostCategory } from "@campus/shared";
import { cn } from "@/lib/utils";

export function CommunityCategoryIcon({
  category,
  className,
}: {
  category: PostCategory | string;
  className?: string;
}) {
  const common = cn("h-3.5 w-3.5", className);
  if (category === "study") return <BookOpen className={common} />;
  if (category === "work") return <Briefcase className={common} />;
  if (category === "daily") return <Coffee className={common} />;
  if (category === "social") return <UsersRound className={common} />;
  return <Tag className={common} />;
}

export const POST_CATEGORY_TONE: Record<string, string> = {
  study: "bg-[#e8f0ff] text-[#31558f]",
  work: "bg-[#fff0d9] text-[#8a5a15]",
  daily: "bg-[#e6f2e2] text-forest-800",
  social: "bg-coral-soft text-[#a13820]",
  market: "bg-lime-soft text-forest-900",
};

export function categoryToneClass(category: string) {
  return POST_CATEGORY_TONE[category] ?? "bg-forest-50 text-forest-800";
}