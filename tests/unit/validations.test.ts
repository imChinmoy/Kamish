import { describe, expect, it } from "vitest";
import {
  AboutYouStepSchema,
  GeneratePlanSchema,
  PracticeRecordCreateSchema,
  TimerHeartbeatSchema,
  WeeklyAvailabilitySchema,
} from "@/lib/validations/planly";
import { computeStudyStreakDays } from "@/server/services/productivity";

describe("Zod Validation Contracts", () => {
  it("requires at least 60 weekly minutes for availability", () => {
    const bad = WeeklyAvailabilitySchema.safeParse({
      mon: 0,
      tue: 0,
      wed: 0,
      thu: 0,
      fri: 0,
      sat: 30,
      sun: 0,
    });
    expect(bad.success).toBe(false);

    const good = WeeklyAvailabilitySchema.safeParse({
      mon: 60,
      tue: 0,
      wed: 0,
      thu: 0,
      fri: 0,
      sat: 0,
      sun: 0,
    });
    expect(good.success).toBe(true);
  });

  it("validates Step 1 AboutYou inputs", () => {
    const valid = AboutYouStepSchema.safeParse({
      role: "Software Engineer",
      experience: "0-2",
      interviewTarget: "FAANG",
      companyRegion: "india",
    });
    expect(valid.success).toBe(true);
  });

  it("validates plan generation name length", () => {
    const invalid = GeneratePlanSchema.safeParse({
      goalId: 1,
      planName: "",
      startDate: "2026-12-17",
      availability: { mon: 60, tue: 60, wed: 0, thu: 60, fri: 60, sat: 60, sun: 0 },
    });
    expect(invalid.success).toBe(false);
  });

  it("validates practice record & timer heartbeat payloads", () => {
    expect(
      PracticeRecordCreateSchema.safeParse({
        subjectId: 1,
        problemTitle: "Two Sum",
        difficulty: "easy",
        isCorrect: true,
        attempts: 1,
        durationMinutes: 15,
      }).success
    ).toBe(true);

    expect(
      TimerHeartbeatSchema.safeParse({
        sessionId: 1,
        activeSeconds: 90,
        sequence: 6,
      }).success
    ).toBe(true);
  });
});

describe("Study Streak Calculator", () => {
  it("counts consecutive active days ending today or yesterday", () => {
    expect(
      computeStudyStreakDays(
        ["2026-12-14", "2026-12-15", "2026-12-16"],
        "2026-12-16"
      )
    ).toBe(3);

    expect(
      computeStudyStreakDays(["2026-12-13", "2026-12-15"], "2026-12-16")
    ).toBe(1);

    expect(computeStudyStreakDays(["2026-12-10"], "2026-12-16")).toBe(0);
  });
});
