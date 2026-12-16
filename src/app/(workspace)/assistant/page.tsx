import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { AssistantClient } from "@/components/assistant/assistant-client";

export const dynamic = "force-dynamic";

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ context?: string; slug?: string; topic?: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/assistant");

  await ensureProfileRecord(user);
  const sp = await searchParams;

  const [conversations, sheets] = await Promise.all([
    db
      .select()
      .from(schema.aiConversations)
      .where(eq(schema.aiConversations.userId, user.id))
      .orderBy(desc(schema.aiConversations.updatedAt))
      .limit(15),
    db
      .select()
      .from(schema.savedStudySheets)
      .where(eq(schema.savedStudySheets.userId, user.id))
      .orderBy(desc(schema.savedStudySheets.createdAt))
      .limit(10),
  ]);

  const messages = conversations[0]
    ? await db
        .select()
        .from(schema.aiMessages)
        .where(
          and(
            eq(schema.aiMessages.conversationId, conversations[0].id),
            eq(schema.aiMessages.userId, user.id)
          )
        )
        .orderBy(asc(schema.aiMessages.createdAt))
    : [];

  const validContexts = [
    "general",
    "roadmap",
    "dsa",
    "system_design",
    "project",
    "placement",
    "resume",
  ] as const;
  const defaultContext = validContexts.includes(sp.context as (typeof validContexts)[number])
    ? (sp.context as (typeof validContexts)[number])
    : "general";

  return (
    <AssistantClient
      initialConversations={conversations}
      initialMessages={messages}
      initialSheets={sheets}
      defaultContext={defaultContext}
      defaultSlug={sp.slug}
      defaultTopic={sp.topic}
    />
  );
}
