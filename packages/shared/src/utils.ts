export function formatPrice(cents: number): string {
  const yuan = cents / 100;
  return `¥${Number.isInteger(yuan) ? yuan.toFixed(0) : yuan.toFixed(2)}`;
}

export function yuanToCents(yuan: number): number {
  return Math.round(yuan * 100);
}

export function maskSensitiveWords(text: string, words: string[]): { text: string; matched: string[] } {
  const matched: string[] = [];
  let masked = text;
  for (const raw of words) {
    const word = raw.trim();
    if (!word) continue;
    if (masked.toLowerCase().includes(word.toLowerCase())) {
      matched.push(word);
      masked = masked.replace(new RegExp(escapeRegExp(word), "gi"), "*".repeat(Math.min(word.length, 4)));
    }
  }
  return { text: masked, matched };
}

export function containsSensitiveWord(text: string, words: string[]): string | null {
  const lower = text.toLowerCase();
  for (const raw of words) {
    const word = raw.trim();
    if (word && lower.includes(word.toLowerCase())) return word;
  }
  return null;
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function generateHandoverCode(randomInt: (max: number) => number): string {
  return String(randomInt(900000) + 100000);
}

export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "青";
  return trimmed.slice(0, 1).toUpperCase();
}

export function cnDate(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function relativeTime(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  const diff = Date.now() - date.getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "刚刚";
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`;
  return cnDate(date).slice(0, 10);
}

export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export type PostCursor = {
  createdAt: number;
  id: string;
};

export function encodePostCursor(cursor: PostCursor): string {
  return `${cursor.createdAt}:${cursor.id}`;
}

export function decodePostCursor(raw: string | null | undefined): PostCursor | null {
  if (!raw) return null;
  const separator = raw.indexOf(":");
  if (separator <= 0) return null;
  const createdAtRaw = raw.slice(0, separator);
  const id = raw.slice(separator + 1);
  if (!/^\d{10,16}$/.test(createdAtRaw) || !/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null;
  const createdAt = Number(createdAtRaw);
  if (!Number.isFinite(createdAt)) return null;
  return { createdAt, id };
}

export function pageRange(total: number, page: number, size: number): number[] {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = Math.max(1, Math.min(current - 2, pages - 4));
  const end = Math.min(pages, start + 4);
  const result: number[] = [];
  for (let i = start; i <= end; i += 1) result.push(i);
  return result;
}