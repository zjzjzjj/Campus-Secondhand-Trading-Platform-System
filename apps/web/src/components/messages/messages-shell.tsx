"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { ConversationListItem } from "@/lib/chat";
import { ConversationSidebar } from "./conversation-sidebar";

export function MessagesShell({
  conversations,
  currentUserId,
  children,
}: {
  conversations: ConversationListItem[];
  currentUserId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isIndex = pathname === "/messages";
  return (
    <div className="container-page pt-4 sm:pt-6">
      <div className="grid h-[calc(100dvh-9.5rem)] overflow-hidden rounded-3xl border border-forest-900/10 bg-paper shadow-card md:h-[calc(100dvh-7.5rem)] lg:h-[calc(100vh-6.5rem)] lg:grid-cols-[330px_1fr]">
        <aside
          className={cn(
            "min-h-0 border-forest-900/10 lg:block lg:border-r",
            isIndex ? "block" : "hidden",
          )}
        >
          <ConversationSidebar conversations={conversations} currentUserId={currentUserId} />
        </aside>
        <section className={cn("min-h-0 min-w-0", isIndex ? "hidden lg:flex" : "flex")}>
          {children}
        </section>
      </div>
    </div>
  );
}