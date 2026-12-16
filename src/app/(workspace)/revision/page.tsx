import { redirect } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { RevisionClient } from "@/components/revision/revision-client";

export const dynamic = "force-dynamic";

export default async function RevisionPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/revision");

  await ensureProfileRecord(user);
  const [cards, sheets] = await Promise.all([
    db
      .select()
      .from(schema.flashcards)
      .where(eq(schema.flashcards.userId, user.id))
      .orderBy(asc(schema.flashcards.nextReviewAt)),
    db
      .select()
      .from(schema.savedStudySheets)
      .where(eq(schema.savedStudySheets.userId, user.id))
      .orderBy(desc(schema.savedStudySheets.createdAt)),
  ]);

  return <RevisionClient initialCards={cards} initialSheets={sheets} />;
}
