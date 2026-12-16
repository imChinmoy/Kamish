import { and, eq } from "drizzle-orm";
import { db, schema } from "./index";
import {
  ACHIEVEMENTS_CATALOG,
  LEARNING_RESOURCES_CATALOG,
  PLACEMENT_TRACKS_CATALOG,
  PROJECTS_CATALOG,
  ROADMAP_CATALOG,
} from "@/lib/curriculum/kamish-catalog";

export async function seedKamishEcosystem(): Promise<{
  roadmapsCount: number;
  roadmapTopicsCount: number;
  achievementsCount: number;
  resourcesCount: number;
  projectsCount: number;
  placementTracksCount: number;
}> {
  let roadmapsCount = 0;
  let roadmapTopicsCount = 0;

  for (const rm of ROADMAP_CATALOG) {
    const existingRm = await db.query.roadmaps.findFirst({
      where: eq(schema.roadmaps.slug, rm.slug),
    });

    let roadmapId: number;
    if (existingRm) {
      roadmapId = existingRm.id;
      await db
        .update(schema.roadmaps)
        .set({
          title: rm.title,
          subtitle: rm.subtitle,
          category: rm.category,
          difficulty: rm.difficulty,
          estHours: rm.estHours,
          description: rm.description,
          objectives: rm.objectives,
          prerequisites: rm.prerequisites,
          tags: rm.tags,
          isFeatured: rm.isFeatured,
          displayOrder: rm.displayOrder,
        })
        .where(eq(schema.roadmaps.id, roadmapId));
    } else {
      const [inserted] = await db
        .insert(schema.roadmaps)
        .values({
          slug: rm.slug,
          title: rm.title,
          subtitle: rm.subtitle,
          category: rm.category,
          difficulty: rm.difficulty,
          estHours: rm.estHours,
          description: rm.description,
          objectives: rm.objectives,
          prerequisites: rm.prerequisites,
          tags: rm.tags,
          isFeatured: rm.isFeatured,
          displayOrder: rm.displayOrder,
        })
        .returning({ id: schema.roadmaps.id });
      roadmapId = inserted.id;
    }
    roadmapsCount++;

    const topicSlugToId = new Map<string, number>();
    const pendingDeps: Array<{ topicSlug: string; prereqSlug: string }> = [];

    for (let sIdx = 0; sIdx < rm.stages.length; sIdx++) {
      const stageSeed = rm.stages[sIdx];
      const existingStage = await db.query.roadmapStages.findFirst({
        where: and(
          eq(schema.roadmapStages.roadmapId, roadmapId),
          eq(schema.roadmapStages.stageOrder, sIdx + 1)
        ),
      });

      const stageEstHours = Math.max(
        4,
        Math.round(
          stageSeed.modules.reduce(
            (acc, m) => acc + m.topics.reduce((tAcc, t) => tAcc + t.estMinutes, 0),
            0
          ) / 60
        )
      );

      let stageId: number;
      if (existingStage) {
        stageId = existingStage.id;
        await db
          .update(schema.roadmapStages)
          .set({
            title: stageSeed.title,
            description: stageSeed.description,
            estHours: stageEstHours,
            milestoneTitle: stageSeed.milestoneTitle,
            xpReward: stageSeed.xpReward,
          })
          .where(eq(schema.roadmapStages.id, stageId));
      } else {
        const [insStage] = await db
          .insert(schema.roadmapStages)
          .values({
            roadmapId,
            stageOrder: sIdx + 1,
            title: stageSeed.title,
            description: stageSeed.description,
            estHours: stageEstHours,
            milestoneTitle: stageSeed.milestoneTitle,
            xpReward: stageSeed.xpReward,
          })
          .returning({ id: schema.roadmapStages.id });
        stageId = insStage.id;
      }

      for (let mIdx = 0; mIdx < stageSeed.modules.length; mIdx++) {
        const modSeed = stageSeed.modules[mIdx];
        const existingMods = await db
          .select()
          .from(schema.roadmapModules)
          .where(
            and(
              eq(schema.roadmapModules.stageId, stageId),
              eq(schema.roadmapModules.moduleOrder, mIdx + 1)
            )
          );
        const modMinutes = modSeed.topics.reduce((a, t) => a + t.estMinutes, 0);

        let moduleId: number;
        if (existingMods[0]) {
          moduleId = existingMods[0].id;
          await db
            .update(schema.roadmapModules)
            .set({
              title: modSeed.title,
              description: modSeed.description,
              estMinutes: modMinutes,
              isOptional: modSeed.isOptional ?? false,
            })
            .where(eq(schema.roadmapModules.id, moduleId));
        } else {
          const [insMod] = await db
            .insert(schema.roadmapModules)
            .values({
              roadmapId,
              stageId,
              moduleOrder: mIdx + 1,
              title: modSeed.title,
              description: modSeed.description,
              estMinutes: modMinutes,
              isOptional: modSeed.isOptional ?? false,
            })
            .returning({ id: schema.roadmapModules.id });
          moduleId = insMod.id;
        }

        for (const tSeed of modSeed.topics) {
          const existingTopic = await db.query.roadmapTopics.findFirst({
            where: and(
              eq(schema.roadmapTopics.roadmapId, roadmapId),
              eq(schema.roadmapTopics.slug, tSeed.slug)
            ),
          });

          let topicId: number;
          if (existingTopic) {
            topicId = existingTopic.id;
            await db
              .update(schema.roadmapTopics)
              .set({
                stageId,
                moduleId,
                title: tSeed.title,
                summary: tSeed.summary,
                whyItMatters: tSeed.whyItMatters,
                estMinutes: tSeed.estMinutes,
                difficulty: tSeed.difficulty,
                xpReward: tSeed.xpReward,
                nodeKind: tSeed.nodeKind,
                posX: tSeed.posX,
                posY: tSeed.posY,
                resources: tSeed.resources,
                practicePrompts: tSeed.practicePrompts,
                isOptional: tSeed.isOptional ?? false,
              })
              .where(eq(schema.roadmapTopics.id, topicId));
          } else {
            const [insTopic] = await db
              .insert(schema.roadmapTopics)
              .values({
                roadmapId,
                stageId,
                moduleId,
                slug: tSeed.slug,
                title: tSeed.title,
                summary: tSeed.summary,
                whyItMatters: tSeed.whyItMatters,
                estMinutes: tSeed.estMinutes,
                difficulty: tSeed.difficulty,
                xpReward: tSeed.xpReward,
                nodeKind: tSeed.nodeKind,
                posX: tSeed.posX,
                posY: tSeed.posY,
                resources: tSeed.resources,
                practicePrompts: tSeed.practicePrompts,
                isOptional: tSeed.isOptional ?? false,
              })
              .returning({ id: schema.roadmapTopics.id });
            topicId = insTopic.id;
          }

          topicSlugToId.set(tSeed.slug, topicId);
          roadmapTopicsCount++;
          for (const prereqSlug of tSeed.prerequisiteSlugs ?? []) {
            pendingDeps.push({ topicSlug: tSeed.slug, prereqSlug });
          }
        }
      }
    }

    for (const dep of pendingDeps) {
      const topicId = topicSlugToId.get(dep.topicSlug);
      const prereqId = topicSlugToId.get(dep.prereqSlug);
      if (topicId && prereqId) {
        await db
          .insert(schema.roadmapDependencies)
          .values({
            roadmapId,
            topicId,
            prerequisiteTopicId: prereqId,
            relationType: "required",
          })
          .onConflictDoNothing();
      }
    }
  }

  for (const ach of ACHIEVEMENTS_CATALOG) {
    await db
      .insert(schema.achievements)
      .values(ach)
      .onConflictDoUpdate({
        target: schema.achievements.slug,
        set: {
          title: ach.title,
          description: ach.description,
          category: ach.category,
          tier: ach.tier,
          xpReward: ach.xpReward,
          ruleType: ach.ruleType,
          ruleTarget: ach.ruleTarget,
          iconName: ach.iconName,
        },
      });
  }

  for (const res of LEARNING_RESOURCES_CATALOG) {
    await db
      .insert(schema.learningResources)
      .values(res)
      .onConflictDoUpdate({
        target: schema.learningResources.slug,
        set: {
          title: res.title,
          category: res.category,
          topicSlug: res.topicSlug,
          resourceType: res.resourceType,
          difficulty: res.difficulty,
          summary: res.summary,
          contentMarkdown: res.contentMarkdown,
          comparisons: res.comparisons,
          checklist: res.checklist,
          codeSnippet: res.codeSnippet,
          estMinutes: res.estMinutes,
        },
      });
  }

  for (const proj of PROJECTS_CATALOG) {
    const existingProj = await db.query.projects.findFirst({
      where: eq(schema.projects.slug, proj.slug),
    });

    let projectId: number;
    if (existingProj) {
      projectId = existingProj.id;
      await db
        .update(schema.projects)
        .set({
          title: proj.title,
          tagline: proj.tagline,
          difficulty: proj.difficulty,
          category: proj.category,
          techStack: proj.techStack,
          estHours: proj.estHours,
          skillsCovered: proj.skillsCovered,
          architectureNotes: proj.architectureNotes,
          githubChecklist: proj.githubChecklist,
          isFeatured: proj.isFeatured,
        })
        .where(eq(schema.projects.id, projectId));
    } else {
      const [insProj] = await db
        .insert(schema.projects)
        .values({
          slug: proj.slug,
          title: proj.title,
          tagline: proj.tagline,
          difficulty: proj.difficulty,
          category: proj.category,
          techStack: proj.techStack,
          estHours: proj.estHours,
          skillsCovered: proj.skillsCovered,
          architectureNotes: proj.architectureNotes,
          githubChecklist: proj.githubChecklist,
          isFeatured: proj.isFeatured,
        })
        .returning({ id: schema.projects.id });
      projectId = insProj.id;
    }

    for (const ms of proj.milestones) {
      const existingMs = await db.query.projectMilestones.findFirst({
        where: and(
          eq(schema.projectMilestones.projectId, projectId),
          eq(schema.projectMilestones.stepOrder, ms.stepOrder)
        ),
      });
      if (existingMs) {
        await db
          .update(schema.projectMilestones)
          .set({
            title: ms.title,
            description: ms.description,
            deliverables: ms.deliverables,
            xpReward: ms.xpReward,
          })
          .where(eq(schema.projectMilestones.id, existingMs.id));
      } else {
        await db.insert(schema.projectMilestones).values({
          projectId,
          stepOrder: ms.stepOrder,
          title: ms.title,
          description: ms.description,
          deliverables: ms.deliverables,
          xpReward: ms.xpReward,
        });
      }
    }
  }

  for (const track of PLACEMENT_TRACKS_CATALOG) {
    await db
      .insert(schema.placementTracks)
      .values(track)
      .onConflictDoUpdate({
        target: schema.placementTracks.slug,
        set: {
          title: track.title,
          trackKind: track.trackKind,
          description: track.description,
          disclaimer: track.disclaimer,
          sections: track.sections,
          estHours: track.estHours,
        },
      });
  }

  return {
    roadmapsCount,
    roadmapTopicsCount,
    achievementsCount: ACHIEVEMENTS_CATALOG.length,
    resourcesCount: LEARNING_RESOURCES_CATALOG.length,
    projectsCount: PROJECTS_CATALOG.length,
    placementTracksCount: PLACEMENT_TRACKS_CATALOG.length,
  };
}
