import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { AiChatRequestSchema } from "@/lib/validations/kamish";
import { sendAiMentorMessage } from "@/server/services/ai";

export async function GET(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const { searchParams } = new URL(request.url);
    const convId = Number(searchParams.get("conversationId") ?? "");

    const conversations = await db
      .select()
      .from(schema.aiConversations)
      .where(eq(schema.aiConversations.userId, ctx.user.id))
      .orderBy(desc(schema.aiConversations.updatedAt))
      .limit(20);

    let messages: Array<typeof schema.aiMessages.$inferSelect> = [];
    const targetConvId =
      Number.isInteger(convId) && convId > 0 ? convId : conversations[0]?.id;

    if (targetConvId) {
      messages = await db
        .select()
        .from(schema.aiMessages)
        .where(
          and(
            eq(schema.aiMessages.conversationId, targetConvId),
            eq(schema.aiMessages.userId, ctx.user.id)
          )
        )
        .orderBy(asc(schema.aiMessages.createdAt));
    }

    return NextResponse.json({ conversations, messages, activeConversationId: targetConvId ?? null });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load AI conversations.");
  }
}

export async function POST(request: Request) {
  const ctx = await requireApiContext({
    request,
    maxBodyBytes: 65_536,
  });
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = AiChatRequestSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const result = await sendAiMentorMessage({
      userId: ctx.user.id,
      ...parsed.data,
    });
    return NextResponse.json(result);
  } catch (err) {
    return serverErrorResponse(err, "AI mentor request failed.", ctx.requestId);
  }
}
