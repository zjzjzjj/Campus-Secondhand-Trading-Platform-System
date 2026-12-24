import Link from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "lime" | "outline" | "ghost" | "danger" | "soft" | "white";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-forest-800 text-paper hover:bg-forest-700 shadow-sm shadow-forest-900/15 border border-transparent",
  lime: "bg-lime text-forest-950 hover:bg-lime-dark shadow-sm shadow-forest-900/10 border border-forest-900/10 font-semibold",
  outline:
    "border border-forest-900/20 bg-paper/70 text-ink hover:border-forest-700 hover:bg-paper",
  ghost: "text-ink-soft hover:bg-forest-900/[0.06] hover:text-ink border border-transparent",
  danger: "bg-coral text-white hover:bg-[#dc5a3c] border border-transparent",
  soft: "bg-forest-50 text-forest-800 hover:bg-forest-100 border border-forest-900/5",
  white: "bg-white text-ink hover:bg-white/90 border border-forest-900/10 shadow-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-5 text-sm rounded-xl gap-2",
  icon: "h-10 w-10 rounded-full justify-center",
};

type CommonProps = {
  variant?: Variant;
  size?: Size;
  className?: string;
  loading?: boolean;
  children?: React.ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  loading,
  children,
  disabled,
  ...props
}: CommonProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: CommonProps & React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition active:scale-[0.98]",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}