import { requireUser } from "@/lib/auth";
import { getConversationList } from "@/lib/chat";
import { MessagesShell } from "@/components/messages/messages-shell";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/messages");
  const conversations = await getConversationList(user.id);
  return (
    <MessagesShell conversations={conversations} currentUserId={user.id}>
      {children}
    </MessagesShell>
  );
}