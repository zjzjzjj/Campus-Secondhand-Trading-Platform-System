"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ImageGallery({
  images,
  title,
}: {
  images: { id: string; url: string }[];
  title: string;
}) {
  const [index, setIndex] = useState(0);
  const active = images[index];

  if (images.length === 0) {
    return (
      <div className="paper-grid grid aspect-[4/3] w-full place-items-center rounded-3xl border border-forest-900/10 bg-forest-50 text-ink-muted">
        <span className="flex flex-col items-center gap-2 text-sm">
          <ImageIcon className="h-8 w-8" />
          暂无图片
        </span>
      </div>
    );
  }

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-forest-900/10 bg-forest-50 shadow-card">
        <img src={active.url} alt={title} className="h-full w-full object-cover" />
        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => setIndex((value) => (value - 1 + images.length) % images.length)}
              className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/60 bg-paper/85 text-ink shadow-soft backdrop-blur transition hover:bg-paper"
              aria-label="上一张图片"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((value) => (value + 1) % images.length)}
              className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/60 bg-paper/85 text-ink shadow-soft backdrop-blur transition hover:bg-paper"
              aria-label="下一张图片"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-forest-950/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
              {index + 1} / {images.length}
            </span>
          </>
        ) : null}
      </div>
      {images.length > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
          {images.map((image, imageIndex) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(imageIndex)}
              className={cn(
                "h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 bg-forest-50 transition",
                imageIndex === index ? "border-forest-700" : "border-transparent opacity-70 hover:opacity-100",
              )}
              aria-label={`查看第 ${imageIndex + 1} 张图片`}
            >
              <img src={image.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}