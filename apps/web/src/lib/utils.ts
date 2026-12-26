import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatPrice } from "@campus/shared";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function yuan(cents: number) {
  return formatPrice(cents);
}

export function safeNextPath(value: string | null | undefined, fallback = "/") {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.trim() !== value) return fallback;
  if (/[\t\r\n]/.test(value)) return fallback;
  return value;
}

export function truncate(value: string, length = 42) {
  return value.length > length ? `${value.slice(0, length)}…` : value;
}

export function plural(count: number, unit: string) {
  return `${count} ${unit}`;
}

export function avatarGradient(seed: string) {
  const palettes = [
    "from-forest-200 to-lime",
    "from-sky-soft to-forest-200",
    "from-[#ffe4d6] to-[#ffd0be]",
    "from-[#ece5ff] to-[#d9ceff]",
    "from-[#ffe9c9] to-[#ffd79c]",
    "from-[#dcf2e5] to-[#b6e1c6]",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return palettes[hash % palettes.length];
}