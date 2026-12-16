import { describe, expect, it } from "vitest";
import {
  buildInterleavedTopicQueue,
  computeAdjustedMinutes,
  getSubjectRecommendations,
  topologicallySortTopics,
} from "@/engine/prioritization";
import {
  checkDeadlineFeasibility,
  computeEstimatedDays,
} from "@/engine/workload";
import { generateStudyPlanSchedule } from "@/engine/scheduler";
import {
  computeCatchUpRecovery,
  detectMissedWork,
  previewAvailabilityAdjustment,
} from "@/engine/recovery";
import type { SyllabusSnapshot, SyllabusTopicSnapshot, WeeklyAvailability } from "@/types/planly";

const DEFAULT_AVAILABILITY: WeeklyAvailability = {
  mon: 120,
  tue: 120,
  wed: 0, // Wednesday rest day
  thu: 120,
  fri: 120,
  sat: 180,
  sun: 0, // Sunday rest day
};

function makeTopic(
  id: number,
  slug: string,
  rank: number,
  prereq: number | null = null,
  mins = 45
): SyllabusTopicSnapshot {
  return {
    topicId: id,
    topicSlug: slug,
    title: `Topic ${slug}`,
    categoryName: "Core",
    subcategoryName: null,
    taskType: "practice",
    difficulty: "medium",
    baseEstMinutes: mins,
    adjustedEstMinutes: mins,
    priorityRank: rank,
    prerequisiteTopicId: prereq,
    included: true,
  };
}

describe("Prioritization Engine", () => {
  it("recommends HLD for experienced engineers and prioritizes DSA", () => {
    const internRecs = getSubjectRecommendations({
      role: "SDE Intern",
      experience: "fresher",
      interviewTarget: "Product-based companies",
    });
    const seniorRecs = getSubjectRecommendations({
      role: "Software Engineer",
      experience: "5+",
      interviewTarget: "FAANG",
    });

    expect(internRecs.find((s) => s.subjectSlug === "hld")?.recommended).toBe(false);
    expect(seniorRecs.find((s) => s.subjectSlug === "hld")?.recommended).toBe(true);
    expect(internRecs.find((s) => s.subjectSlug === "dsa")?.priorityWeight).toBe(100);
  });

  it("enforces topological prerequisite order regardless of priorityRank", () => {
    const t1 = makeTopic(1, "arrays", 50, null);
    const t2 = makeTopic(2, "two-pointers", 10, 1); // higher rank number, depends on t1
    const t3 = makeTopic(3, "trees", 5, 2); // depends on t2

    const sorted = topologicallySortTopics([t3, t2, t1]);
    expect(sorted.map((t) => t.topicId)).toEqual([1, 2, 3]);
  });

  it("scales topic minutes deterministically by knowledge level", () => {
    const newMins = computeAdjustedMinutes(60, "new_to_this", "theory");
    const strongMins = computeAdjustedMinutes(60, "strong", "theory");
    expect(newMins).toBeGreaterThan(strongMins);
    expect(newMins).toBe(80);
    expect(strongMins).toBe(25);
  });

  it("interleaves subjects rather than exhausting one subject completely first", () => {
    const queue = buildInterleavedTopicQueue([
      {
        subjectId: 1,
        subjectSlug: "dsa",
        subjectName: "DSA",
        knowledgeLevel: "intermediate",
        priorityWeight: 80,
        estMinutes: 180,
        topics: [makeTopic(1, "a1", 1), makeTopic(2, "a2", 2), makeTopic(3, "a3", 3)],
      },
      {
        subjectId: 2,
        subjectSlug: "dbms",
        subjectName: "DBMS",
        knowledgeLevel: "basic",
        priorityWeight: 60,
        estMinutes: 120,
        topics: [makeTopic(4, "d1", 1), makeTopic(5, "d2", 2)],
      },
    ]);

    const firstThreeSubjects = queue.slice(0, 3).map((q) => q.subjectSlug);
    expect(firstThreeSubjects).toContain("dsa");
    expect(firstThreeSubjects).toContain("dbms");
  });
});

describe("Workload & Deterministic Scheduler", () => {
  const sampleSyllabus: SyllabusSnapshot = {
    totalEstMinutes: 420,
    subjects: [
      {
        subjectId: 1,
        subjectSlug: "dsa",
        subjectName: "DSA",
        knowledgeLevel: "basic",
        priorityWeight: 90,
        estMinutes: 300,
        topics: [
          makeTopic(1, "arrays", 1, null, 60),
          makeTopic(2, "binary-search", 2, 1, 60),
          makeTopic(3, "trees", 3, 2, 90),
          makeTopic(4, "graphs", 4, 3, 90),
        ],
      },
      {
        subjectId: 2,
        subjectSlug: "dbms",
        subjectName: "DBMS",
        knowledgeLevel: "intermediate",
        priorityWeight: 60,
        estMinutes: 120,
        topics: [makeTopic(5, "sql-joins", 1, null, 60), makeTopic(6, "indexing", 2, 5, 60)],
      },
    ],
  };

  it("marks 0-minute days as Day Off and never assigns tasks on them", () => {
    // 2026-12-14 is Monday
    const schedule = generateStudyPlanSchedule({
      syllabus: sampleSyllabus,
      availability: DEFAULT_AVAILABILITY,
      startDate: "2026-12-14",
    });

    const wednesday = schedule.sprints[0].days[2]; // Dec 16 (Wed)
    expect(wednesday.isDayOff).toBe(true);
    expect(wednesday.tasks).toHaveLength(0);
    expect(wednesday.estMinutes).toBe(0);
  });

  it("produces deterministic output across identical runs", () => {
    const run1 = generateStudyPlanSchedule({
      syllabus: sampleSyllabus,
      availability: DEFAULT_AVAILABILITY,
      startDate: "2026-12-14",
    });
    const run2 = generateStudyPlanSchedule({
      syllabus: sampleSyllabus,
      availability: DEFAULT_AVAILABILITY,
      startDate: "2026-12-14",
    });
    expect(run1).toEqual(run2);
    expect(run1.sprints.length).toBeGreaterThanOrEqual(1);
    expect(run1.milestones.length).toBe(run1.sprints.length);
  });

  it("flags infeasible target completion dates accurately", () => {
    const tight = checkDeadlineFeasibility(600, DEFAULT_AVAILABILITY, "2026-12-14", "2026-12-16");
    expect(tight.feasible).toBe(false);
    expect(tight.compressionRatio).toBeGreaterThan(1);
    expect(tight.message).toContain("tighter than your weekly schedule");

    const est = computeEstimatedDays(480, DEFAULT_AVAILABILITY, "2026-12-14");
    expect(est.estimatedDays).toBeGreaterThanOrEqual(4);
  });

  it("extends sprints and paces tasks cleanly through an explicit later targetCompletionDate", () => {
    const schedule = generateStudyPlanSchedule({
      syllabus: sampleSyllabus,
      availability: DEFAULT_AVAILABILITY,
      startDate: "2026-12-16",
      targetCompletionDate: "2027-01-30",
    });

    expect(schedule.completionDate).toBe("2027-01-30");
    expect(schedule.estimatedDays).toBe(46);
    expect(schedule.sprints.length).toBeGreaterThanOrEqual(6);
    // Ensure active days in later sprints still receive structured tasks
    const finalWeek = schedule.sprints[schedule.sprints.length - 1];
    const finalActiveDays = finalWeek.days.filter((d) => !d.isDayOff);
    expect(finalActiveDays.every((d) => d.tasks.length > 0)).toBe(true);
  });

  it("respects a tighter targetCompletionDate without overflowing past the deadline", () => {
    const schedule = generateStudyPlanSchedule({
      syllabus: sampleSyllabus,
      availability: DEFAULT_AVAILABILITY,
      startDate: "2026-12-14",
      targetCompletionDate: "2026-12-16",
    });

    expect(schedule.completionDate).toBe("2026-12-16");
    expect(schedule.feasibility.feasible).toBe(false);
    expect(schedule.estimatedDays).toBe(3);
  });
});

describe("Missed-Day Recovery & Adjustment", () => {
  const days = [
    {
      id: 1,
      sprintId: 10,
      planDayNo: 1,
      sprintDayNo: 1,
      calendarDate: "2026-12-14",
      status: "missed" as const,
      availableMinutes: 120,
      estMinutes: 90,
      actualMinutes: 0,
      isDayOff: false,
      isCatchUpDay: false,
    },
    {
      id: 2,
      sprintId: 10,
      planDayNo: 2,
      sprintDayNo: 2,
      calendarDate: "2026-12-15",
      status: "partially_completed" as const,
      availableMinutes: 120,
      estMinutes: 60,
      actualMinutes: 30,
      isDayOff: false,
      isCatchUpDay: false,
    },
    {
      id: 3,
      sprintId: 10,
      planDayNo: 3,
      sprintDayNo: 3,
      calendarDate: "2026-12-16",
      status: "not_started" as const,
      availableMinutes: 120,
      estMinutes: 60,
      actualMinutes: 0,
      isDayOff: false,
      isCatchUpDay: false,
    },
  ];

  const tasks = [
    {
      id: 101,
      dayId: 1,
      sprintId: 10,
      title: "Overdue Task 1",
      status: "not_started" as const,
      estMinutes: 45,
      actualMinutes: 0,
      rank: 1,
      isCarriedForward: false,
      isBacklog: false,
    },
    {
      id: 102,
      dayId: 1,
      sprintId: 10,
      title: "Overdue Task 2",
      status: "not_started" as const,
      estMinutes: 45,
      actualMinutes: 0,
      rank: 2,
      isCarriedForward: false,
      isBacklog: false,
    },
    {
      id: 103,
      dayId: 2,
      sprintId: 10,
      title: "Completed Task",
      status: "completed" as const,
      estMinutes: 30,
      actualMinutes: 30,
      rank: 1,
      isCarriedForward: false,
      isBacklog: false,
    },
    {
      id: 104,
      dayId: 2,
      sprintId: 10,
      title: "Overdue Task 3",
      status: "not_started" as const,
      estMinutes: 30,
      actualMinutes: 0,
      rank: 2,
      isCarriedForward: false,
      isBacklog: false,
    },
    {
      id: 105,
      dayId: 3,
      sprintId: 10,
      title: "Today Task",
      status: "not_started" as const,
      estMinutes: 60,
      actualMinutes: 0,
      rank: 1,
      isCarriedForward: false,
      isBacklog: false,
    },
  ];

  it("detects overdue incomplete work while ignoring completed tasks", () => {
    const missed = detectMissedWork(days, tasks, "2026-12-16");
    expect(missed.required).toBe(true);
    expect(missed.missedDaysCount).toBe(2);
    expect(missed.pendingTasksCount).toBe(3);
    expect(missed.estimatedCatchUpMinutes).toBe(120);
  });

  it("supports move_to_backlog without shifting remaining dates", () => {
    const res = computeCatchUpRecovery({
      days,
      tasks,
      availability: DEFAULT_AVAILABILITY,
      todayIso: "2026-12-16",
      strategy: "move_to_backlog",
    });
    expect(res.backlogCount).toBe(3);
    expect(res.shiftedDaysCount).toBe(0);
    expect(res.newCompletionDate).toBe("2026-12-16");
  });

  it("supports add_catch_up_day and shifts upcoming days forward", () => {
    const res = computeCatchUpRecovery({
      days,
      tasks,
      availability: DEFAULT_AVAILABILITY,
      todayIso: "2026-12-16",
      strategy: "add_catch_up_day",
    });
    expect(res.newCatchUpDays.length).toBeGreaterThanOrEqual(1);
    expect(res.shiftedDaysCount).toBe(res.newCatchUpDays.length);
    expect(res.shiftedDatesByDayId[3]).toBe("2026-12-17");
  });

  it("supports rebalance_remaining without blindly overloading future days", () => {
    const res = computeCatchUpRecovery({
      days,
      tasks,
      availability: DEFAULT_AVAILABILITY,
      todayIso: "2026-12-16",
      strategy: "rebalance_remaining",
    });
    expect(res.dayAssignments).toHaveLength(3);
    expect(res.rebalancedCount).toBeGreaterThanOrEqual(2);
  });

  it("previews availability adjustments while preserving completed tasks", () => {
    const preview = previewAvailabilityAdjustment({
      days,
      tasks,
      currentCompletionDate: "2026-12-16",
      newAvailability: { ...DEFAULT_AVAILABILITY, wed: 60 },
      todayIso: "2026-12-16",
    });
    const scheduledTaskIds = preview.repurchasedSchedule.flatMap((d) => d.taskIds);
    expect(scheduledTaskIds).not.toContain(103); // completed task stays untouched
    expect(scheduledTaskIds).toContain(105);
  });
});
