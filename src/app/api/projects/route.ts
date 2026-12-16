import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { ProjectProgressPatchSchema } from "@/lib/validations/kamish";
import { awardXpAndSync } from "@/server/services/gamification";
import { invalidateUserOverviewCaches } from "@/lib/redis";

export async function PATCH(request: Request) {
  const ctx = await requireApiContext({
    request,
    rateLimitScope: "write_mutation",
    maxBodyBytes: 32_768,
  });
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = ProjectProgressPatchSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const project = await db.query.projects.findFirst({
      where: eq(schema.projects.id, parsed.data.projectId),
    });
    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

    const milestones = await db
      .select()
      .from(schema.projectMilestones)
      .where(eq(schema.projectMilestones.projectId, project.id))
      .orderBy(asc(schema.projectMilestones.stepOrder));

    const existing = await db.query.userProjectProgress.findFirst({
      where: and(
        eq(schema.userProjectProgress.userId, ctx.user.id),
        eq(schema.userProjectProgress.projectId, project.id)
      ),
    });

    let completedIds = [...(existing?.completedMilestoneIds ?? [])];
    let awardedXpResult = null;

    if (parsed.data.toggleMilestoneId !== undefined) {
      const targetMs = milestones.find((m) => m.id === parsed.data.toggleMilestoneId);
      if (!targetMs) {
        return NextResponse.json({ error: "Milestone not found for project." }, { status: 404 });
      }
      if (completedIds.includes(targetMs.id)) {
        completedIds = completedIds.filter((id) => id !== targetMs.id);
      } else {
        completedIds.push(targetMs.id);
        awardedXpResult = await awardXpAndSync({
          userId: ctx.user.id,
          eventKey: `project_milestone:${targetMs.id}`,
          sourceType: "project_milestone",
          sourceId: String(targetMs.id),
          xpAmount: targetMs.xpReward,
          description: `Project milestone: ${project.title} — ${targetMs.title}`,
        });
      }
    }

    const derivedStatus =
      parsed.data.status ??
      (completedIds.length >= milestones.length && milestones.length > 0
        ? "completed"
        : completedIds.length > 0
          ? "in_progress"
          : existing?.status ?? "not_started");

    let saved;
    if (existing) {
      const [upd] = await db
        .update(schema.userProjectProgress)
        .set({
          status: derivedStatus,
          completedMilestoneIds: completedIds,
          repoUrl: parsed.data.repoUrl ?? existing.repoUrl,
          notes: parsed.data.notes ?? existing.notes,
          updatedAt: new Date(),
        })
        .where(eq(schema.userProjectProgress.id, existing.id))
        .returning();
      saved = upd;
    } else {
      const [ins] = await db
        .insert(schema.userProjectProgress)
        .values({
          userId: ctx.user.id,
          projectId: project.id,
          status: derivedStatus,
          completedMilestoneIds: completedIds,
          repoUrl: parsed.data.repoUrl ?? "",
          notes: parsed.data.notes ?? "",
        })
        .returning();
      saved = ins;
    }

    await invalidateUserOverviewCaches(ctx.user.id, true);
    return NextResponse.json({ progress: saved, xpResult: awardedXpResult });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update project progress.", ctx.requestId);
  }
}
