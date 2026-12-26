"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const tones = [
  [100,205,224], [22,192,169], [51,233,176], [167,255,198], [89,247,240], [37,202,249],
  [45,142,247], [99,115,239], [116,161,255], [107,232,255], [41,198,243], [45,150,228],
];
const preference = "qinghe-pause-tide";

// 在低分辨率画布绘制连续色带，保留文字区域的浅底。
function paint(image: ImageData, time: number, dx: number, dy: number, mobile: boolean) {
  const { width, height, data } = image;
  const t = time * 1.12;
  let n = 0;
  for (let j = 0; j < height; j++) {
    const v = j / height - dy;
    const mid = .59 + .16 * Math.sin(t + v * 2.35) + dx;
    const bend = .34 * Math.cos(t * .79 + v * 3.3);
    for (let i = 0; i < width; i++) {
      const u = i / width;
      const flow = Math.sin(u * 7.4 - v * 2.2 + t * .9 + bend);
      const z = Math.min(10.99, Math.max(0, 4.95 + 10 * (u - mid) + 1.35 * flow + 1.35 * (v - .5) + bend));
      const k = Math.floor(z), f = z - k, a = tones[k], b = tones[k + 1];
      const glow = .63 / (1 + 12 * (z - 4.38) ** 2) + .24 / (1 + 6 * (z - 8.65) ** 2);
      const calm = mobile ? .66 / (1 + Math.exp(10 * (v - .68) + 3 * (u - .7))) : .65 / (1 + Math.exp(16 * (u - .45)));
      const white = glow * (1 - calm);
      const amount = 1 - calm - white;
      data[n++] = (a[0] + (b[0] - a[0]) * f) * amount + 203 * calm + 220 * white;
      data[n++] = (a[1] + (b[1] - a[1]) * f) * amount + 251 * calm + 255 * white;
      data[n++] = (a[2] + (b[2] - a[2]) * f) * amount + 227 * calm + 255 * white;
      data[n++] = 255;
    }
  }
}

export function Tide() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState<boolean | null>(null);
  const toggle = useRef(() => {});
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const host = canvas.parentElement!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let saved = false;
    try { saved = localStorage.getItem(preference) === "1"; } catch {}
    let stop = saved || reduced.matches, visible = false, mobile = false;
    let time = 0, frame = 0, prev = 0, px = 0, py = 0, dx = 0, dy = 0;
    let pixels: ImageData;
    function draw() {
      if (!pixels) return;
      paint(pixels, time, dx, dy, mobile);
      ctx!.putImageData(pixels, 0, 0);
    }
    const resize = new ResizeObserver(() => {
      if (!canvas.clientWidth) return;
      mobile = canvas.clientWidth < 700;
      const scale = Math.min(.55, 310 / canvas.clientWidth);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      pixels = ctx.createImageData(canvas.width, canvas.height);
      draw();
    });
    function tick(now: number) {
      const elapsed = now - prev;
      if (elapsed >= (mobile ? 48 : 32)) {
        time += Math.min(elapsed, 90) / 1000;
        prev = now;
        dx += (px - dx) * .13;
        dy += (py - dy) * .13;
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      setPaused(stop);
      if (stop || !visible || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) {
        prev = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    toggle.current = () => {
      saved = stop = !stop;
      try { localStorage.setItem(preference, stop ? "1" : "0"); } catch {}
      sync();
    };
    const observe = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    const reset = () => { px = py = 0; };
    const motion = () => { stop = saved || reduced.matches; reset(); sync(); };
    const move = (e: PointerEvent) => {
      if (!frame || mobile || reduced.matches || e.pointerType !== "mouse") return;
      const rect = host.getBoundingClientRect();
      px = ((e.clientX - rect.left) / rect.width - .5) * .094;
      py = ((e.clientY - rect.top) / rect.height - .5) * .13;
    };
    resize.observe(canvas);
    observe.observe(host);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", motion);
    return () => {
      cancelAnimationFrame(frame);
      observe.disconnect();
      resize.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", motion);
    };
  }, []);
  return <>
    <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />
    {paused !== null && <button type="button" aria-label={paused ? "播放光效" : "暂停光效"}
      className="absolute bottom-1 left-2 z-10 grid size-11 place-items-center text-forest-900 md:inset-auto md:right-3 md:top-3"
      onClick={() => toggle.current()}>
      <span className="grid size-8 place-items-center rounded-full bg-white/75 hover:bg-white">
        {paused ? <Play size={15} fill="currentColor"/> : <Pause size={15} fill="currentColor"/>}
      </span>
    </button>}
  </>;
}
