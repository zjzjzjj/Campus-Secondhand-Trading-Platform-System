"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type GalleryImage = { id: string; url: string; width: number; height: number };

export function PostGallery({ images, title }: { images: GalleryImage[]; title: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function handleScroll() {
    const node = trackRef.current;
    if (!node) return;
    const next = Math.round(node.scrollLeft / Math.max(node.clientWidth, 1));
    setIndex(Math.max(0, Math.min(next, images.length - 1)));
  }

  function goTo(next: number) {
    const node = trackRef.current;
    if (!node) return;
    const target = Math.max(0, Math.min(next, images.length - 1));
    node.scrollTo({ left: target * node.clientWidth, behavior: "smooth" });
    setIndex(target);
  }

  if (images.length === 0) {
    return (
      <div className="paper-grid grid aspect-[4/5] w-full place-items-center rounded-[1.75rem] border border-forest-900/10 text-sm text-ink-muted">
        暂无图片
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-forest-900/10 bg-[#e9e4d7] shadow-card">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {images.map((image, i) => (
          <div
            key={image.id}
            className="relative flex h-[420px] w-full shrink-0 snap-center items-center justify-center overflow-hidden sm:h-[560px] lg:h-[600px]"
          >
            <img
              src={image.url}
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
            />
            <img
              src={image.url}
              alt={`${title} 图片 ${i + 1}`}
              width={image.width}
              height={image.height}
              loading={i === 0 ? "eager" : "lazy"}
              className="relative z-10 max-h-full max-w-full object-contain"
            />
          </div>
        ))}
      </div>

      {images.length > 1 ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 hidden -translate-y-1/2 justify-between px-3 sm:flex">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              aria-label="上一张图片"
              className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-forest-950/55 text-white backdrop-blur transition hover:bg-forest-950/80 disabled:pointer-events-none disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === images.length - 1}
              aria-label="下一张图片"
              className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-forest-950/55 text-white backdrop-blur transition hover:bg-forest-950/80 disabled:pointer-events-none disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <span className="absolute right-4 top-4 z-20 rounded-full bg-forest-950/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
            {index + 1}/{images.length}
          </span>
          <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center gap-1.5">
            {images.map((image, i) => (
              <button
                key={image.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`查看第 ${i + 1} 张图片`}
                className={cn(
                  "h-1.5 rounded-full bg-white/70 shadow-sm transition-all",
                  i === index ? "w-5 bg-white" : "w-1.5 hover:bg-white",
                )}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}