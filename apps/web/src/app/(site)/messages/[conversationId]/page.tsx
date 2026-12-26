import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getConversationDetail } from "@/lib/chat";
import { ChatRoom } from "@/components/messages/chat-room";

export const metadata: Metadata = { title: "聊天" };

export default async function ConversationPage({ params, searchParams }: { searchParams: Promise<{ order?: string }>; params: Promise<{ conversationId: string }> }) {
  const user = await requireUser("/messages");
  const { conversationId } = await params;
  const detail = await getConversationDetail(conversationId, user.id, (await searchParams).order);
  if (!detail) notFound();
  return (
    <ChatRoom key={conversationId}
      order={detail.order}
      conversationId={detail.conversation.id}
      conversation={detail.conversation}
      listing={detail.listing}
      counterpart={detail.counterpart}
      initialMessages={detail.messages}
      currentUserId={user.id}
    />
  );
}