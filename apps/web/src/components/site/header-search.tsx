"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";

export function HeaderSearch() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (path !== "/") return;
    const update = () => setScrolled(window.scrollY > 225);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [path]);
  if (path === "/listings" || (path === "/" && !scrolled)) return null;
  return (
    <form action="/listings" className="relative hidden min-w-0 max-w-sm flex-1 lg:block">
      <Search className="absolute left-3 top-3 size-4 text-ink-muted"/>
      <input name="q" type="search" aria-label="搜索闲置" placeholder="搜教材、耳机、自行车…"
        className="h-10 w-full rounded-xl border border-forest-900/10 bg-white pl-10 pr-3 text-sm"/>
    </form>
  );
}
