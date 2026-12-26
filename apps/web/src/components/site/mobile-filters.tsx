"use client";

import { useState, useEffect } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Modal } from "@/components/ui/modal";

export function MobileFilters({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => setOpen(false), []);
  return <div className="lg:hidden">
    <button type="button" disabled={open === null} className="flex h-11 items-center gap-1 px-2 text-xs font-semibold text-forest-800" onClick={() => setOpen(true)}>
      <SlidersHorizontal size={15}/> 筛选
    </button>
    <Modal open={!!open} title="筛选闲置" onClose={() => setOpen(false)}>
      <div onClick={e => { if ((e.target as Element).closest("a")) setOpen(false); }}>{children}</div>
    </Modal>
  </div>;
}
