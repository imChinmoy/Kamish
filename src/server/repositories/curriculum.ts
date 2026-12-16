import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { seedCurriculum } from "@/lib/db/seed";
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
  await ensureCurriculumSeeded();

  const subjectsList = await db
    .select()
    .from(schema.subjects)
    .orderBy(asc(schema.subjects.displayOrder));

  const topicsList = await db
    .select()
    .from(schema.topics)
    .orderBy(asc(schema.topics.priorityRank), asc(schema.topics.id));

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

export async function detectLevelsFromUserActivity(
  userId: string
): Promise<Record<number, { level: KnowledgeLevel; solvedCount: number; detected: boolean }>> {
  const records = await db
    .select({
      subjectId: schema.practiceRecords.subjectId,
      isCorrect: schema.practiceRecords.isCorrect,
    })
    .from(schema.practiceRecords)
    .where(eq(schema.practiceRecords.userId, userId));

  const stats = new Map<number, { total: number; correct: number }>();
  for (const r of records) {
    const cur = stats.get(r.subjectId) ?? { total: 0, correct: 0 };
    cur.total += 1;
    if (r.isCorrect) cur.correct += 1;
    stats.set(r.subjectId, cur);
  }

  const out: Record<number, { level: KnowledgeLevel; solvedCount: number; detected: boolean }> =
    {};

  for (const [subjectId, s] of stats.entries()) {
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
    out[subjectId] = { level, solvedCount: s.correct, detected: true };
  }

  return out;
}
