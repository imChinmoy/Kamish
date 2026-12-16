import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { seedCurriculum } from "@/lib/db/seed";
import { RedisKeys, cacheGetOrSet } from "@/lib/redis";
import type { KnowledgeLevel } from "@/types/planly";

export async function ensureCurriculumSeeded() {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.subjects);

  if (count === 0) {
    await seedCurriculum();
  }
}

export async function getAllSubjectsWithTopics() {
  return await cacheGetOrSet(
    RedisKeys.catalogSubjects(),
    { ttlSeconds: 3600, swrSeconds: 300 },
    async () => {
      await ensureCurriculumSeeded();

      const [subjectsList, topicsList] = await Promise.all([
        db.select().from(schema.subjects).orderBy(asc(schema.subjects.displayOrder)),
        db
          .select()
          .from(schema.topics)
          .orderBy(asc(schema.topics.priorityRank), asc(schema.topics.id)),
      ]);

      const topicsBySubject = new Map<number, typeof topicsList>();
      for (const t of topicsList) {
        const arr = topicsBySubject.get(t.subjectId) ?? [];
        arr.push(t);
        topicsBySubject.set(t.subjectId, arr);
      }

      return subjectsList.map((s) => ({
        ...s,
        topics: topicsBySubject.get(s.id) ?? [],
      }));
    }
  );
}

export async function detectLevelsFromUserActivity(
  userId: string
): Promise<Record<number, { level: KnowledgeLevel; solvedCount: number; detected: boolean }>> {
  const grouped = await db
    .select({
      subjectId: schema.practiceRecords.subjectId,
      total: sql<number>`count(*)::int`,
      correct: sql<number>`sum(case when ${schema.practiceRecords.isCorrect} then 1 else 0 end)::int`,
    })
    .from(schema.practiceRecords)
    .where(eq(schema.practiceRecords.userId, userId))
    .groupBy(schema.practiceRecords.subjectId);

  const out: Record<number, { level: KnowledgeLevel; solvedCount: number; detected: boolean }> =
    {};

  for (const s of grouped) {
    if (s.total < 2) continue;
    const accuracy = s.correct / s.total;
    let level: KnowledgeLevel = "basic";
    if (s.correct >= 15 && accuracy >= 0.75) {
      level = "strong";
    } else if (s.correct >= 6 && accuracy >= 0.6) {
      level = "intermediate";
    } else if (s.correct >= 2) {
      level = "basic";
    } else {
      level = "new_to_this";
    }
    out[s.subjectId] = { level, solvedCount: s.correct, detected: true };
  }

  return out;
}
