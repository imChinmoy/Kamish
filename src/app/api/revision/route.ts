import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { FlashcardCreateSchema, FlashcardReviewSchema } from "@/lib/validations/kamish";
import { computeSm2Review } from "@/engine/gamification";
import { awardXpAndSync } from "@/server/services/gamification";
import {
  checkRateLimit,
  invalidateUserOverviewCaches,
  rateLimitExceededResponse,
} from "@/lib/redis";

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const [cards, sheets] = await Promise.all([
      db
        .select()
        .from(schema.flashcards)
        .where(eq(schema.flashcards.userId, ctx.user.id))
        .orderBy(asc(schema.flashcards.nextReviewAt)),
      db
        .select()
        .from(schema.savedStudySheets)
        .where(eq(schema.savedStudySheets.userId, ctx.user.id))
        .orderBy(desc(schema.savedStudySheets.createdAt)),
    ]);
    return NextResponse.json({ flashcards: cards, studySheets: sheets });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load revision center.");
  }
}

export async function POST(request: Request) {
  const ctx = await requireApiContext({
    request,
    rateLimitScope: "revision_review",
    maxBodyBytes: 32_768,
  });
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();

    if ("flashcardId" in body) {
      const parsed = FlashcardReviewSchema.safeParse(body);
      if (!parsed.success) return validationErrorResponse(parsed.error);

      const cardCooldown = await checkRateLimit(
        "revision_review",
        `${ctx.user.id}:card:${parsed.data.flashcardId}`,
        { limit: 3, windowSeconds: 60 }
      );
      if (!cardCooldown.allowed) {
        return rateLimitExceededResponse(
          cardCooldown,
          "Wait a moment before reviewing this same flashcard again."
        );
      }

      const card = await db.query.flashcards.findFirst({
        where: and(
          eq(schema.flashcards.id, parsed.data.flashcardId),
          eq(schema.flashcards.userId, ctx.user.id)
        ),
      });
      if (!card) return NextResponse.json({ error: "Flashcard not found." }, { status: 404 });

      const sm2 = computeSm2Review({
        easeFactor: card.easeFactor,
        intervalDays: card.intervalDays,
        repetitions: card.repetitions,
        quality: parsed.data.quality,
      });

      const { updated, reviewRow } = await db.transaction(async (tx) => {
        const [upd] = await tx
          .update(schema.flashcards)
          .set({
            easeFactor: sm2.easeFactor,
            intervalDays: sm2.intervalDays,
            repetitions: sm2.repetitions,
            nextReviewAt: sm2.nextReviewAt,
            lastReviewedAt: new Date(),
          })
          .where(
            and(
              eq(schema.flashcards.id, card.id),
              eq(schema.flashcards.userId, ctx.user.id)
            )
          )
          .returning();

        const [rev] = await tx
          .insert(schema.flashcardReviews)
          .values({
            userId: ctx.user.id,
            flashcardId: card.id,
            quality: parsed.data.quality,
          })
          .returning();

        return { updated: upd, reviewRow: rev };
      });

      const xpResult = await awardXpAndSync({
        userId: ctx.user.id,
        eventKey: `revision_review:${reviewRow.id}`,
        sourceType: "revision_review",
        sourceId: String(card.id),
        xpAmount: parsed.data.quality >= 3 ? 12 : 5,
        description: `Reviewed flashcard (${card.topicSlug})`,
      });

      await invalidateUserOverviewCaches(ctx.user.id, true);

      return NextResponse.json({ flashcard: updated, xpResult });
    }

    const parsed = FlashcardCreateSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const [created] = await db
      .insert(schema.flashcards)
      .values({
        userId: ctx.user.id,
        topicSlug: parsed.data.topicSlug,
        front: parsed.data.front,
        back: parsed.data.back,
        difficulty: parsed.data.difficulty,
      })
      .returning();

    return NextResponse.json({ flashcard: created }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update revision center.");
  }
}
