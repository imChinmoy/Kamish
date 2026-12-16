import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import {
  detectLevelsFromUserActivity,
  getAllSubjectsWithTopics,
} from "@/server/repositories/curriculum";
import {
  buildSyllabusSnapshotForGoal,
  createOrResumeDraft,
  discardDraft,
  getActiveDraftForUser,
  saveDraftStep,
} from "@/server/services/onboarding";
import { SaveDraftSchema } from "@/lib/validations/planly";
import { z } from "zod";

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const [catalog, draftData, detectedLevels] = await Promise.all([
      getAllSubjectsWithTopics(),
      getActiveDraftForUser(ctx.user.id),
      detectLevelsFromUserActivity(ctx.user.id),
    ]);

    let snapshot = null;
    if (draftData?.draft) {
      const hasSelected = draftData.userSubjects.some((s) => s.selected);
      if (hasSelected) {
        snapshot = await buildSyllabusSnapshotForGoal(ctx.user.id, draftData.draft.id);
      }
    }

    return NextResponse.json({
      catalog,
      draft: draftData?.draft ?? null,
      userSubjects: draftData?.userSubjects ?? [],
      userTopics: draftData?.userTopics ?? [],
      versions: draftData?.versions ?? [],
      detectedLevels,
      snapshot: snapshot?.snapshot ?? null,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load onboarding state.");
  }
}

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = SaveDraftSchema.extend({
      goalId: z.number().int().positive().optional(),
    }).safeParse(body);

    if (!parsed.success) return validationErrorResponse(parsed.error);

    let goalId = parsed.data.goalId;
    if (!goalId) {
      const created = await createOrResumeDraft(ctx.user.id);
      goalId = created.draft.id;
    }

    const { goalId: _ignored, ...payload } = parsed.data;
    void _ignored;
    const updatedGoal = await saveDraftStep(ctx.user.id, goalId, payload);

    let snapshot = null;
    if (
      updatedGoal.wizardStep === "draft_levels_confirmed" ||
      updatedGoal.wizardStep === "draft_syllabus_reviewed" ||
      updatedGoal.wizardStep === "draft_availability_selected" ||
      updatedGoal.wizardStep === "draft_preview_ready"
    ) {
      const built = await buildSyllabusSnapshotForGoal(ctx.user.id, updatedGoal.id, {
        saveVersion: payload.excludedTopicIds !== undefined || updatedGoal.wizardStep === "draft_levels_confirmed",
        changeSummary:
          payload.excludedTopicIds !== undefined
            ? "Customized syllabus topics"
            : "Updated subject levels",
      });
      snapshot = built.snapshot;
    }

    const refreshed = await getActiveDraftForUser(ctx.user.id);

    return NextResponse.json({
      draft: updatedGoal,
      userSubjects: refreshed?.userSubjects ?? [],
      versions: refreshed?.versions ?? [],
      snapshot,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to save draft.");
  }
}

export async function DELETE(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    const { searchParams } = new URL(request.url);
    const goalId = Number(searchParams.get("goalId"));
    if (!Number.isInteger(goalId) || goalId <= 0) {
      return NextResponse.json({ error: "Invalid goalId" }, { status: 400 });
    }
    await discardDraft(ctx.user.id, goalId);
    return NextResponse.json({ discarded: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to discard draft.");
  }
}
