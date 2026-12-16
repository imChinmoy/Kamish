import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { SavedItemToggleSchema } from "@/lib/validations/kamish";
import { invalidateUserOverviewCaches } from "@/lib/redis";

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const items = await db
      .select()
      .from(schema.userSavedItems)
      .where(eq(schema.userSavedItems.userId, ctx.user.id))
      .orderBy(desc(schema.userSavedItems.createdAt));
    return NextResponse.json({ items });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load saved items.");
  }
}

export async function POST(request: Request) {
  const ctx = await requireApiContext({
    request,
    rateLimitScope: "write_mutation",
    maxBodyBytes: 16_384,
  });
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = SavedItemToggleSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const existing = await db.query.userSavedItems.findFirst({
      where: and(
        eq(schema.userSavedItems.userId, ctx.user.id),
        eq(schema.userSavedItems.itemType, parsed.data.itemType),
        eq(schema.userSavedItems.itemSlug, parsed.data.itemSlug)
      ),
    });

    if (existing) {
      await db
        .delete(schema.userSavedItems)
        .where(
          and(
            eq(schema.userSavedItems.id, existing.id),
            eq(schema.userSavedItems.userId, ctx.user.id)
          )
        );
      await invalidateUserOverviewCaches(ctx.user.id, false);
      return NextResponse.json({ saved: false });
    }

    await db.insert(schema.userSavedItems).values({
      userId: ctx.user.id,
      itemType: parsed.data.itemType,
      itemSlug: parsed.data.itemSlug,
      title: parsed.data.title,
      href: parsed.data.href,
    });
    await invalidateUserOverviewCaches(ctx.user.id, false);
    return NextResponse.json({ saved: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update saved bookmark.");
  }
}
