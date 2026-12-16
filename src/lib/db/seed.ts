import { eq } from "drizzle-orm";
import { db, schema } from "./index";
import { CURRICULUM_CATALOG } from "@/lib/curriculum/catalog";
import { seedKamishEcosystem } from "./seed-kamish";

export async function seedCurriculum(): Promise<{ subjectsCount: number; topicsCount: number }> {
  let subjectsCount = 0;
  let topicsCount = 0;

  for (const subjectSeed of CURRICULUM_CATALOG) {
    const existingSubject = await db.query.subjects.findFirst({
      where: eq(schema.subjects.slug, subjectSeed.slug),
    });

    let subjectId: number;
    if (existingSubject) {
      subjectId = existingSubject.id;
      await db
        .update(schema.subjects)
        .set({
          name: subjectSeed.name,
          description: subjectSeed.description,
          defaultImportance: subjectSeed.defaultImportance,
          displayOrder: subjectSeed.displayOrder,
          isCore: subjectSeed.isCore,
        })
        .where(eq(schema.subjects.id, subjectId));
    } else {
      const [inserted] = await db
        .insert(schema.subjects)
        .values({
          slug: subjectSeed.slug,
          name: subjectSeed.name,
          description: subjectSeed.description,
          defaultImportance: subjectSeed.defaultImportance,
          displayOrder: subjectSeed.displayOrder,
          isCore: subjectSeed.isCore,
        })
        .returning({ id: schema.subjects.id });
      subjectId = inserted.id;
    }
    subjectsCount++;

    const slugToId = new Map<string, number>();

    // First pass: upsert topics without prerequisites
    for (const topicSeed of subjectSeed.topics) {
      const existingTopic = await db.query.topics.findFirst({
        where: eq(schema.topics.slug, topicSeed.slug),
      });

      let topicId: number;
      if (existingTopic) {
        topicId = existingTopic.id;
        await db
          .update(schema.topics)
          .set({
            subjectId,
            title: topicSeed.title,
            categoryName: topicSeed.categoryName,
            subcategoryName: topicSeed.subcategoryName,
            taskType: topicSeed.taskType,
            difficulty: topicSeed.difficulty,
            baseEstMinutes: topicSeed.baseEstMinutes,
            priorityRank: topicSeed.priorityRank,
            objectives: topicSeed.objectives,
            practiceProblemsCount: topicSeed.practiceProblemsCount,
          })
          .where(eq(schema.topics.id, topicId));
      } else {
        const [insertedTopic] = await db
          .insert(schema.topics)
          .values({
            subjectId,
            slug: topicSeed.slug,
            title: topicSeed.title,
            categoryName: topicSeed.categoryName,
            subcategoryName: topicSeed.subcategoryName,
            taskType: topicSeed.taskType,
            difficulty: topicSeed.difficulty,
            baseEstMinutes: topicSeed.baseEstMinutes,
            priorityRank: topicSeed.priorityRank,
            objectives: topicSeed.objectives,
            practiceProblemsCount: topicSeed.practiceProblemsCount,
          })
          .returning({ id: schema.topics.id });
        topicId = insertedTopic.id;
      }

      slugToId.set(topicSeed.slug, topicId);
      topicsCount++;
    }

    // Second pass: wire prerequisiteTopicId
    for (const topicSeed of subjectSeed.topics) {
      const topicId = slugToId.get(topicSeed.slug);
      const prereqId = topicSeed.prerequisiteSlug
        ? slugToId.get(topicSeed.prerequisiteSlug) ?? null
        : null;
      if (topicId) {
        await db
          .update(schema.topics)
          .set({ prerequisiteTopicId: prereqId })
          .where(eq(schema.topics.id, topicId));
      }
    }
  }

  return { subjectsCount, topicsCount };
}

if (require.main === module) {
  Promise.all([seedCurriculum(), seedKamishEcosystem()])
    .then(([res, kamish]) => {
      console.log(
        `Seeded ${res.subjectsCount} subjects, ${res.topicsCount} topics, ` +
          `${kamish.roadmapsCount} roadmaps (${kamish.roadmapTopicsCount} nodes), ` +
          `${kamish.achievementsCount} achievements, ${kamish.resourcesCount} resources, ` +
          `${kamish.projectsCount} projects, ${kamish.placementTracksCount} placement tracks.`
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Failed to seed database:", err);
      process.exit(1);
    });
}
