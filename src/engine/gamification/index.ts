import type { LevelTitle } from "@/types/kamish";

export interface LevelThreshold {
  levelNumber: number;
  title: LevelTitle;
  minXp: number;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  { levelNumber: 1, title: "Beginner", minXp: 0 },
  { levelNumber: 2, title: "Explorer", minXp: 150 },
  { levelNumber: 3, title: "Builder", minXp: 400 },
  { levelNumber: 4, title: "Engineer", minXp: 800 },
  { levelNumber: 5, title: "Specialist", minXp: 1400 },
  { levelNumber: 6, title: "Architect", minXp: 2200 },
  { levelNumber: 7, title: "Master", minXp: 3300 },
];

export interface LevelProgressInfo {
  levelNumber: number;
  levelTitle: LevelTitle;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number | null;
  progressPercent: number;
  xpToNextLevel: number;
}

/** Deterministic XP -> Level calculation independent of UI and DB. */
export function computeLevelFromXp(totalXp: number): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let current = LEVEL_THRESHOLDS[0];
  let next: LevelThreshold | null = LEVEL_THRESHOLDS[1] ?? null;

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (safeXp >= LEVEL_THRESHOLDS[i].minXp) {
      current = LEVEL_THRESHOLDS[i];
      next = LEVEL_THRESHOLDS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      levelNumber: current.levelNumber,
      levelTitle: current.title,
      totalXp: safeXp,
      currentLevelFloorXp: current.minXp,
      nextLevelXp: null,
      progressPercent: 100,
      xpToNextLevel: 0,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = safeXp - current.minXp;
  const progressPercent = span > 0 ? Math.min(100, Math.round((gained / span) * 100)) : 100;

  return {
    levelNumber: current.levelNumber,
    levelTitle: current.title,
    totalXp: safeXp,
    currentLevelFloorXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPercent,
    xpToNextLevel: Math.max(0, next.minXp - safeXp),
  };
}

export interface Sm2Input {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  /** 0 = complete blackout .. 5 = effortless recall */
  quality: number;
  now?: Date;
}

export interface Sm2Result {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: Date;
}

/** Deterministic SM-2 spaced-repetition scheduler for revision flashcards. */
export function computeSm2Review(input: Sm2Input): Sm2Result {
  const q = Math.max(0, Math.min(5, Math.round(input.quality)));
  const now = input.now ?? new Date();

  let repetitions = input.repetitions;
  let intervalDays = input.intervalDays;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * input.easeFactor);
    repetitions += 1;
  }

  const nextEase = Math.max(
    1.3,
    Number((input.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
  );

  const nextReviewAt = new Date(now.getTime() + intervalDays * 86_400_000);

  return {
    easeFactor: nextEase,
    intervalDays,
    repetitions,
    nextReviewAt,
  };
}
