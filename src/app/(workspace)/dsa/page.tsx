import { asc, desc, eq } from "drizzle-orm";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { CURRICULUM_CATALOG } from "@/lib/curriculum/catalog";
import { DsaLabClient } from "@/components/dsa/dsa-lab-client";

export const dynamic = "force-dynamic";

export default async function DsaPage() {
  const user = await getAuthenticatedUser();

  let topicsList: Array<{
    id: number;
    slug: string;
    title: string;
    categoryName: string;
    difficulty: string;
    baseEstMinutes: number;
    objectives: string[];
    solvedCount: number;
    accuracyPercent: number | null;
  }> = [];

  let generatedQuestions: Array<{
    id: number;
    questionType: "mcq" | "dsa" | "coding" | "system_design";
    topicSlug: string;
    title: string;
    difficulty: string;
    promptMarkdown: string;
    options: string[];
    starterCode: string;
    explanation: string;
    hints: string[];
  }> = [];

  if (hasConfiguredDatabaseUrl()) {
    try {
      if (user) await ensureProfileRecord(user);
      const dsaSub = await db.query.subjects.findFirst({
        where: eq(schema.subjects.slug, "dsa"),
      });

      if (dsaSub) {
        const [rawTopics, practice, userQs] = await Promise.all([
          db
            .select()
            .from(schema.topics)
            .where(eq(schema.topics.subjectId, dsaSub.id))
            .orderBy(asc(schema.topics.priorityRank)),
          user
            ? db
                .select()
                .from(schema.practiceRecords)
                .where(eq(schema.practiceRecords.userId, user.id))
            : Promise.resolve([]),
          user
            ? db
                .select()
                .from(schema.generatedQuestions)
                .where(eq(schema.generatedQuestions.userId, user.id))
                .orderBy(desc(schema.generatedQuestions.createdAt))
                .limit(10)
            : Promise.resolve([]),
        ]);

        const byTopic = new Map<number, { total: number; correct: number }>();
        for (const p of practice) {
          if (!p.topicId) continue;
          const cur = byTopic.get(p.topicId) ?? { total: 0, correct: 0 };
          cur.total += 1;
          if (p.isCorrect) cur.correct += 1;
          byTopic.set(p.topicId, cur);
        }

        topicsList = rawTopics.map((t) => {
          const st = byTopic.get(t.id);
          return {
            id: t.id,
            slug: t.slug,
            title: t.title,
            categoryName: t.categoryName,
            difficulty: t.difficulty,
            baseEstMinutes: t.baseEstMinutes,
            objectives: t.objectives,
            solvedCount: st?.total ?? 0,
            accuracyPercent: st ? Math.round((st.correct / st.total) * 100) : null,
          };
        });

        generatedQuestions = userQs;
      }
    } catch {
      topicsList = [];
    }
  }

  if (topicsList.length === 0) {
    const dsaSeed = CURRICULUM_CATALOG.find((s) => s.slug === "dsa");
    topicsList = (dsaSeed?.topics ?? []).map((t, i) => ({
      id: i + 1,
      slug: t.slug,
      title: t.title,
      categoryName: t.categoryName,
      difficulty: t.difficulty,
      baseEstMinutes: t.baseEstMinutes,
      objectives: t.objectives,
      solvedCount: 0,
      accuracyPercent: null,
    }));
  }

  return (
    <DsaLabClient
      isAuthenticated={Boolean(user)}
      topics={topicsList}
      initialQuestions={generatedQuestions}
    />
  );
}
