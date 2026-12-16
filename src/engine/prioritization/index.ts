import type {
  ExperienceOption,
  InterviewTargetOption,
  KnowledgeLevel,
  RoleOption,
  SyllabusSubjectSnapshot,
  SyllabusTopicSnapshot,
  TaskPriority,
  TaskType,
} from "@/types/planly";

export const LEVEL_TIME_MULTIPLIERS: Record<KnowledgeLevel, number> = {
  new_to_this: 1.35,
  basic: 1.15,
  intermediate: 0.95,
  strong: 0.65,
};

export interface SubjectRecommendation {
  subjectSlug: string;
  recommended: boolean;
  priorityWeight: number;
  reason: string;
}

export function getSubjectRecommendations(input: {
  role: RoleOption;
  experience: ExperienceOption;
  interviewTarget: InterviewTargetOption;
}): SubjectRecommendation[] {
  const isIntern = input.role === "SDE Intern" || input.experience === "fresher";
  const isSenior = input.experience === "2-5" || input.experience === "5+";
  const isFaang = input.interviewTarget === "FAANG";
  const isBackend = input.role === "Backend Engineer";

  return [
    {
      subjectSlug: "dsa",
      recommended: true,
      priorityWeight: isIntern || isFaang ? 100 : 90,
      reason: "Core coding interview foundation across all target companies",
    },
    {
      subjectSlug: "dbms",
      recommended: true,
      priorityWeight: isBackend ? 85 : 70,
      reason: "SQL queries, indexing, and transactions are frequently tested",
    },
    {
      subjectSlug: "oops",
      recommended: true,
      priorityWeight: isIntern ? 75 : 65,
      reason: "Essential for clean code rounds and object modeling",
    },
    {
      subjectSlug: "operating-system",
      recommended: isIntern || isFaang || isBackend,
      priorityWeight: 55,
      reason: "Processes, concurrency, and memory are staple CS fundamentals",
    },
    {
      subjectSlug: "computer-networks",
      recommended: isIntern || isBackend,
      priorityWeight: 50,
      reason: "TCP/IP, HTTP/TLS, and DNS appear in backend & core CS rounds",
    },
    {
      subjectSlug: "lld",
      recommended: !isIntern || isFaang,
      priorityWeight: isSenior ? 90 : 65,
      reason: "Machine coding & design patterns carry heavy weight for FTE roles",
    },
    {
      subjectSlug: "hld",
      recommended: isSenior,
      priorityWeight: isSenior ? 95 : 40,
      reason: isSenior
        ? "Critical for 2+ YOE system design rounds"
        : "Optional stretch topic once DSA & core CS are solid",
    },
  ];
}

export function computeAdjustedMinutes(
  baseMinutes: number,
  level: KnowledgeLevel,
  taskType: TaskType
): number {
  const multiplier = LEVEL_TIME_MULTIPLIERS[level] ?? 1.0;
  // Strong learners trim theory reading more aggressively while keeping focused practice
  const typeFactor = level === "strong" && taskType === "theory" ? 0.65 : 1.0;
  const raw = Math.round((baseMinutes * multiplier * typeFactor) / 5) * 5;
  return Math.max(15, raw);
}

export function topologicallySortTopics(
  topics: SyllabusTopicSnapshot[]
): SyllabusTopicSnapshot[] {
  const included = topics.filter((t) => t.included);
  const byId = new Map<number, SyllabusTopicSnapshot>();
  for (const t of included) byId.set(t.topicId, t);

  const inDegree = new Map<number, number>();
  const children = new Map<number, number[]>();

  for (const t of included) {
    inDegree.set(t.topicId, 0);
    children.set(t.topicId, []);
  }

  for (const t of included) {
    if (t.prerequisiteTopicId !== null && byId.has(t.prerequisiteTopicId)) {
      inDegree.set(t.topicId, (inDegree.get(t.topicId) ?? 0) + 1);
      children.get(t.prerequisiteTopicId)?.push(t.topicId);
    }
  }

  const ready: SyllabusTopicSnapshot[] = [];
  for (const t of included) {
    if ((inDegree.get(t.topicId) ?? 0) === 0) {
      ready.push(t);
    }
  }
  ready.sort((a, b) => a.priorityRank - b.priorityRank || a.topicId - b.topicId);

  const ordered: SyllabusTopicSnapshot[] = [];
  while (ready.length > 0) {
    const current = ready.shift()!;
    ordered.push(current);
    for (const childId of children.get(current.topicId) ?? []) {
      const nextDeg = (inDegree.get(childId) ?? 1) - 1;
      inDegree.set(childId, nextDeg);
      if (nextDeg === 0) {
        const child = byId.get(childId);
        if (child) {
          ready.push(child);
          ready.sort((a, b) => a.priorityRank - b.priorityRank || a.topicId - b.topicId);
        }
      }
    }
  }

  // Fallback if a cycle existed in custom input
  if (ordered.length < included.length) {
    const seen = new Set(ordered.map((t) => t.topicId));
    const remaining = included
      .filter((t) => !seen.has(t.topicId))
      .sort((a, b) => a.priorityRank - b.priorityRank);
    ordered.push(...remaining);
  }

  return ordered;
}

export interface PrioritizedTopicItem {
  subjectId: number;
  subjectSlug: string;
  subjectName: string;
  knowledgeLevel: KnowledgeLevel;
  priority: TaskPriority;
  topic: SyllabusTopicSnapshot;
}

/**
 * Deterministic weighted round-robin interleaving across subjects.
 * Higher-priority subjects receive proportionally more slots per cycle without
 * starving secondary subjects.
 */
export function buildInterleavedTopicQueue(
  subjects: SyllabusSubjectSnapshot[]
): PrioritizedTopicItem[] {
  const queues = subjects
    .map((sub) => ({
      subject: sub,
      topics: topologicallySortTopics(sub.topics),
      weight: Math.max(10, sub.priorityWeight),
      cursor: 0,
      progressRatio: 0,
    }))
    .filter((q) => q.topics.length > 0);

  if (queues.length === 0) return [];

  const totalTopics = queues.reduce((sum, q) => sum + q.topics.length, 0);
  const result: PrioritizedTopicItem[] = [];

  // Weighted deficit tracking: pick subject with lowest (dispatchedCount / weight)
  const dispatched = new Map<number, number>();
  for (const q of queues) dispatched.set(q.subject.subjectId, 0);

  while (result.length < totalTopics) {
    const active = queues.filter((q) => q.cursor < q.topics.length);
    if (active.length === 0) break;

    active.sort((a, b) => {
      const scoreA = (dispatched.get(a.subject.subjectId) ?? 0) / a.weight;
      const scoreB = (dispatched.get(b.subject.subjectId) ?? 0) / b.weight;
      if (Math.abs(scoreA - scoreB) > 1e-6) return scoreA - scoreB;
      return b.weight - a.weight || a.subject.subjectId - b.subject.subjectId;
    });

    const chosen = active[0];
    const topic = chosen.topics[chosen.cursor++];
    dispatched.set(
      chosen.subject.subjectId,
      (dispatched.get(chosen.subject.subjectId) ?? 0) + 1
    );

    const priority: TaskPriority =
      chosen.weight >= 85 || topic.difficulty === "hard"
        ? "high"
        : chosen.weight >= 55
          ? "medium"
          : "low";

    result.push({
      subjectId: chosen.subject.subjectId,
      subjectSlug: chosen.subject.subjectSlug,
      subjectName: chosen.subject.subjectName,
      knowledgeLevel: chosen.subject.knowledgeLevel,
      priority,
      topic,
    });
  }

  return result;
}
