"use client";

import * as React from "react";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

export type RiveSceneId =
  | "kamish-logo"
  | "learning-companion"
  | "roadmap-progress"
  | "achievements"
  | "empty-state"
  | "focus-session";

export interface RiveAssetMeta {
  id: RiveSceneId;
  src: string;
  stateMachine: string;
  available: boolean;
}

/**
 * Registry of compiled `.riv` assets in `public/rive/`.
 * Set `available: true` once the corresponding `.riv` file has been exported from Rive Editor
 * and placed at `public/rive/<id>.riv`. While `false`, RiveScene renders the state-synchronized fallback.
 */
export const RIVE_ASSET_REGISTRY: Record<RiveSceneId, RiveAssetMeta> = {
  "kamish-logo": {
    id: "kamish-logo",
    src: "/rive/kamish-logo.riv",
    stateMachine: "idle",
    available: true,
  },
  "learning-companion": {
    id: "learning-companion",
    src: "/rive/learning-companion.riv",
    stateMachine: "CompanionSM",
    available: false,
  },
  "roadmap-progress": {
    id: "roadmap-progress",
    src: "/rive/roadmap-progress.riv",
    stateMachine: "RoadmapProgressSM",
    available: false,
  },
  achievements: {
    id: "achievements",
    src: "/rive/achievements.riv",
    stateMachine: "AchievementSM",
    available: false,
  },
  "empty-state": {
    id: "empty-state",
    src: "/rive/empty-state.riv",
    stateMachine: "EmptyStateSM",
    available: false,
  },
  "focus-session": {
    id: "focus-session",
    src: "/rive/focus-session.riv",
    stateMachine: "FocusSM",
    available: false,
  },
};

export interface RiveStateInputs {
  progress?: number;
  isCompleted?: boolean;
  isActive?: boolean;
  isLoading?: boolean;
  isCelebrating?: boolean;
  difficulty?: number;
  companionMood?: number;
  variant?: number;
}

interface RiveContextValue {
  themeModeIndex: number;
  reducedMotion: boolean;
  assets: Record<RiveSceneId, RiveAssetMeta>;
}

const RiveContext = React.createContext<RiveContextValue>({
  themeModeIndex: 1,
  reducedMotion: false,
  assets: RIVE_ASSET_REGISTRY,
});

export function useRiveContext() {
  return React.useContext(RiveContext);
}

export function RiveProvider({ children }: { children: React.ReactNode }) {
  const { settings, isDark, reducedMotion } = useKamishTheme();
  const themeModeIndex =
    settings.themeMode === "amoled" ? 2 : isDark ? 1 : 0;

  return (
    <RiveContext.Provider
      value={{
        themeModeIndex,
        reducedMotion,
        assets: RIVE_ASSET_REGISTRY,
      }}
    >
      {children}
    </RiveContext.Provider>
  );
}
