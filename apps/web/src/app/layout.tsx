import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { AmbientBackground } from "@/components/site/ambient-background";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "青禾集市 · 校园二手交易",
    template: "%s · 青禾集市",
  },
  description: "面向校园的闲置交易社区，发布、聊天、预约面交，让闲置在校园里继续发光。",
};

export const viewport: Viewport = {
  themeColor: "#1d352b",
  width: "device-width",
  initialScale: 1,
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <AmbientBackground />
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              borderRadius: "14px",
              border: "1px solid rgba(29, 53, 43, 0.12)",
              background: "#fffdf8",
              color: "#15241d",
            },
          }}
        />
      </body>
    </html>
  );
}