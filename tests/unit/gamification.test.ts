import { describe, expect, it } from "vitest";
import { computeLevelFromXp, computeSm2Review } from "@/engine/gamification";
import {
  AiChatRequestSchema,
  ThemePreferencesPatchSchema,
} from "@/lib/validations/kamish";
import { CURATED_PALETTES, resolveEffectiveTokens } from "@/lib/theme/palettes";

describe("KAMISH Gamification Engine", () => {
  it("maps XP deterministically across all 7 career levels", () => {
    expect(computeLevelFromXp(0)).toMatchObject({
      levelNumber: 1,
      levelTitle: "Beginner",
      xpToNextLevel: 150,
    });
    expect(computeLevelFromXp(150)).toMatchObject({
      levelNumber: 2,
      levelTitle: "Explorer",
    });
    expect(computeLevelFromXp(850)).toMatchObject({
      levelNumber: 4,
      levelTitle: "Engineer",
    });
    expect(computeLevelFromXp(5000)).toMatchObject({
      levelNumber: 7,
      levelTitle: "Master",
      progressPercent: 100,
      xpToNextLevel: 0,
    });
  });

  it("resets interval on poor SM-2 recall and scales cleanly on good recall", () => {
    const first = computeSm2Review({
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      quality: 4,
      now: new Date("2026-12-16T00:00:00Z"),
    });
    expect(first.intervalDays).toBe(1);
    expect(first.repetitions).toBe(1);

    const second = computeSm2Review({
      easeFactor: first.easeFactor,
      intervalDays: first.intervalDays,
      repetitions: first.repetitions,
      quality: 5,
      now: new Date("2026-12-17T00:00:00Z"),
    });
    expect(second.intervalDays).toBe(6);
    expect(second.repetitions).toBe(2);

    const failed = computeSm2Review({
      easeFactor: second.easeFactor,
      intervalDays: second.intervalDays,
      repetitions: second.repetitions,
      quality: 1,
      now: new Date("2026-12-23T00:00:00Z"),
    });
    expect(failed.intervalDays).toBe(1);
    expect(failed.repetitions).toBe(0);
  });
});

describe("KAMISH Theme Engine & Validations", () => {
  it("ships all 8 curated palettes and supports AMOLED surface overrides", () => {
    expect(CURATED_PALETTES).toHaveLength(8);
    const amoled = resolveEffectiveTokens(
      {
        themeMode: "amoled",
        palettePreset: "graphite-lime",
        uiDensity: "comfortable",
        fontScale: "default",
        radiusStyle: "rounded",
        motionIntensity: "full",
        sidebarCollapsed: false,
        customLightTokens: null,
        customDarkTokens: null,
      },
      false
    );
    expect(amoled.isAmoled).toBe(true);
    expect(amoled.tokens.background).toBe("#000000");
    expect(amoled.tokens.primary).toBe("#a3e635");
  });

  it("validates hex tokens and AI prompts", () => {
    expect(
      ThemePreferencesPatchSchema.safeParse({
        themeMode: "amoled",
        customDarkTokens: { primary: "#a3e635" },
      }).success
    ).toBe(true);

    expect(
      ThemePreferencesPatchSchema.safeParse({
        customDarkTokens: { primary: "not-a-hex" },
      }).success
    ).toBe(false);

    expect(
      AiChatRequestSchema.safeParse({
        contextType: "system_design",
        message: "Explain Redis consistent hashing",
      }).success
    ).toBe(true);
  });
});
