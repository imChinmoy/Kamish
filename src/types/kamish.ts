export type ThemeMode = "light" | "dark" | "system" | "amoled";

export type PalettePresetId =
  | "midnight-indigo"
  | "graphite-lime"
  | "obsidian-violet"
  | "forest-mint"
  | "ember"
  | "arctic-blue"
  | "rose-quartz"
  | "solar-gold"
  | "custom";

export interface ThemeTokens {
  background: string;
  surface: string;
  surfaceElevated: string;
  foreground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  success: string;
  warning: string;
  danger: string;
  focusRing: string;
}

export type UiDensity = "compact" | "comfortable" | "spacious";
export type FontScale = "small" | "default" | "large";
export type RadiusStyle = "rounded" | "sharp";
export type MotionIntensity = "full" | "subtle" | "reduced";

export type RoadmapCategory =
  | "frontend"
  | "backend"
  | "fullstack"
  | "flutter-mobile"
  | "android"
  | "ai-ml"
  | "data-engineering"
  | "devops-cloud"
  | "cybersecurity"
  | "system-design"
  | "languages"
  | "cs-fundamentals";

export type RoadmapNodeStatus = "not_started" | "in_progress" | "completed" | "skipped";

export type LevelTitle =
  | "Beginner"
  | "Explorer"
  | "Builder"
  | "Engineer"
  | "Specialist"
  | "Architect"
  | "Master";

export interface UserThemeSettings {
  themeMode: ThemeMode;
  palettePreset: PalettePresetId;
  uiDensity: UiDensity;
  fontScale: FontScale;
  radiusStyle: RadiusStyle;
  motionIntensity: MotionIntensity;
  sidebarCollapsed: boolean;
  customLightTokens: Partial<ThemeTokens> | null;
  customDarkTokens: Partial<ThemeTokens> | null;
}
