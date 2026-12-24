import { and, eq } from "drizzle-orm";
import { conversations, getDb, sensitiveWords } from "@campus/db";
import { maskSensitiveWords, messageInputSchema } from "@campus/shared";
import { AppError, handleRouteError, ok, parseJson, rateLimit, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { appendMessage, emitMessageEvent, getConversationDetail } from "@/lib/chat";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    const { id } = await params;
    const detail = await getConversationDetail(id, user.id);
    if (!detail) throw new AppError("会话不存在或无权查看", 404);
    const after = new URL(request.url).searchParams.get("after");
    const messages = after
      ? detail.messages.filter((message) => new Date(message.createdAt).getTime() > new Date(after).getTime())
      : detail.messages;
    return ok({ ...detail, messages });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制，无法发送消息", 403);
    rateLimit(`message:${user.id}`, 40, 60 * 1000);
    const { id } = await params;
    const input = await parseJson(request, messageInputSchema);
    const db = getDb();
    const rows = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
    const conversation = rows[0];
    if (!conversation) throw new AppError("会话不存在", 404);
    if (conversation.buyerId !== user.id && conversation.sellerId !== user.id) {
      throw new AppError("无权在该会话中发送消息", 403);
    }
    let content = input.content;
    let masked = false;
    if (input.type === "text") {
      const words = await db.select({ word: sensitiveWords.word }).from(sensitiveWords);
      const result = maskSensitiveWords(content, words.map((item) => item.word));
      content = result.text;
      masked = result.matched.length > 0;
    }
    if (input.type === "image" && input.imageUrl && !/^(\/api\/files\/|\/demo\/)/.test(input.imageUrl)) {
      throw new AppError("图片地址不合法", 422);
    }
    const message = await appendMessage(db, {
      conversation,
      senderId: user.id,
      type: input.type,
      content: input.type === "image" ? "[图片]" : content,
      imageUrl: input.type === "image" ? input.imageUrl : null,
      senderName: user.name,
      bumpUnread: true,
    });
    await emitMessageEvent([conversation.buyerId, conversation.sellerId], "message:new", {
      conversationId: id,
      message,
    });
    return ok({ message, masked }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}