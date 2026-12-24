import { SiteFooter, SiteHeader } from "@/components/site/header";
import { MobileNav } from "@/components/site/mobile-nav";
import { getCurrentUser, getUnreadCounts } from "@/lib/auth";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const unread = user ? await getUnreadCounts(user.id) : { messages: 0, notifications: 0 };
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 pb-24 md:pb-0">{children}</main>
      <SiteFooter />
      <MobileNav
        isLoggedIn={Boolean(user)}
        unreadMessages={unread.messages}
        unreadNotifications={unread.notifications}
      />
    </div>
  );
}