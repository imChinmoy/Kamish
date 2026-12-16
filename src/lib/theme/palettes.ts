import type {
  FontScale,
  MotionIntensity,
  PalettePresetId,
  RadiusStyle,
  ThemeMode,
  ThemeTokens,
  UiDensity,
  UserThemeSettings,
} from "@/types/kamish";

export interface CuratedPalette {
  id: Exclude<PalettePresetId, "custom">;
  name: string;
  tagline: string;
  previewSwatches: [string, string, string];
  light: ThemeTokens;
  dark: ThemeTokens;
}

export const CURATED_PALETTES: CuratedPalette[] = [
  {
    id: "midnight-indigo",
    name: "Midnight Indigo",
    tagline: "Deep navy surfaces, muted indigo focus, ice-slate contrast",
    previewSwatches: ["#0b1120", "#6366f1", "#e0e7ff"],
    light: {
      background: "#f8fafc",
      surface: "#ffffff",
      surfaceElevated: "#f1f5f9",
      foreground: "#0f172a",
      muted: "#f1f5f9",
      mutedForeground: "#475569",
      border: "#e2e8f0",
      primary: "#4f46e5",
      primaryForeground: "#ffffff",
      secondary: "#e0e7ff",
      secondaryForeground: "#312e81",
      success: "#16a34a",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#4f46e5",
    },
    dark: {
      background: "#090d16",
      surface: "#101624",
      surfaceElevated: "#161e31",
      foreground: "#f1f5f9",
      muted: "#151c2c",
      mutedForeground: "#94a3b8",
      border: "#1f293d",
      primary: "#818cf8",
      primaryForeground: "#090d16",
      secondary: "#1e2942",
      secondaryForeground: "#e0e7ff",
      success: "#22c55e",
      warning: "#f59e0b",
      danger: "#f87171",
      focusRing: "#818cf8",
    },
  },
  {
    id: "graphite-lime",
    name: "Graphite Lime",
    tagline: "High-contrast carbon graphite paired with precision electric lime",
    previewSwatches: ["#111315", "#84cc16", "#ecfccb"],
    light: {
      background: "#f8f9fa",
      surface: "#ffffff",
      surfaceElevated: "#f1f3f5",
      foreground: "#141619",
      muted: "#f1f3f5",
      mutedForeground: "#525866",
      border: "#dfe3e8",
      primary: "#4d7c0f",
      primaryForeground: "#ffffff",
      secondary: "#ecfccb",
      secondaryForeground: "#365314",
      success: "#15803d",
      warning: "#ca8a04",
      danger: "#dc2626",
      focusRing: "#4d7c0f",
    },
    dark: {
      background: "#0d0f11",
      surface: "#15181c",
      surfaceElevated: "#1c2026",
      foreground: "#f3f4f6",
      muted: "#1b1f24",
      mutedForeground: "#9ca3af",
      border: "#262b33",
      primary: "#a3e635",
      primaryForeground: "#0d0f11",
      secondary: "#232a1c",
      secondaryForeground: "#ecfccb",
      success: "#4ade80",
      warning: "#fbbf24",
      danger: "#f87171",
      focusRing: "#a3e635",
    },
  },
  {
    id: "obsidian-violet",
    name: "Obsidian Violet",
    tagline: "Near-black obsidian canvas with restrained lavender highlights",
    previewSwatches: ["#0d0a14", "#8b5cf6", "#ede9fe"],
    light: {
      background: "#faf9fc",
      surface: "#ffffff",
      surfaceElevated: "#f3f1f8",
      foreground: "#171321",
      muted: "#f3f1f8",
      mutedForeground: "#5b546b",
      border: "#e5e1ef",
      primary: "#6d28d9",
      primaryForeground: "#ffffff",
      secondary: "#ede9fe",
      secondaryForeground: "#4c1d95",
      success: "#16a34a",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#6d28d9",
    },
    dark: {
      background: "#0a0810",
      surface: "#120f1c",
      surfaceElevated: "#1a1628",
      foreground: "#f5f3ff",
      muted: "#181424",
      mutedForeground: "#a39bb8",
      border: "#27213a",
      primary: "#a78bfa",
      primaryForeground: "#0a0810",
      secondary: "#241d38",
      secondaryForeground: "#ede9fe",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#f87171",
      focusRing: "#a78bfa",
    },
  },
  {
    id: "forest-mint",
    name: "Forest Mint",
    tagline: "Deep botanical slate with calm mint & sage clarity",
    previewSwatches: ["#07120e", "#10b981", "#d1fae5"],
    light: {
      background: "#f7faf8",
      surface: "#ffffff",
      surfaceElevated: "#eef5f1",
      foreground: "#0e1d16",
      muted: "#eef5f1",
      mutedForeground: "#4b6357",
      border: "#dce7e0",
      primary: "#047857",
      primaryForeground: "#ffffff",
      secondary: "#d1fae5",
      secondaryForeground: "#064e3b",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#047857",
    },
    dark: {
      background: "#07110d",
      surface: "#0d1b15",
      surfaceElevated: "#13261e",
      foreground: "#ecfdf5",
      muted: "#12221b",
      mutedForeground: "#8fb3a3",
      border: "#1d352a",
      primary: "#34d399",
      primaryForeground: "#07110d",
      secondary: "#133126",
      secondaryForeground: "#d1fae5",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#f87171",
      focusRing: "#34d399",
    },
  },
  {
    id: "ember",
    name: "Ember",
    tagline: "Warm charcoal editorial surfaces paired with burnt terracotta",
    previewSwatches: ["#14100f", "#ea580c", "#ffedd5"],
    light: {
      background: "#fbf9f7",
      surface: "#ffffff",
      surfaceElevated: "#f5f0ec",
      foreground: "#1c1512",
      muted: "#f5f0ec",
      mutedForeground: "#695a53",
      border: "#e8dfd9",
      primary: "#c2410c",
      primaryForeground: "#ffffff",
      secondary: "#ffedd5",
      secondaryForeground: "#7c2d12",
      success: "#15803d",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#c2410c",
    },
    dark: {
      background: "#110d0c",
      surface: "#1a1412",
      surfaceElevated: "#241c19",
      foreground: "#faf5f2",
      muted: "#211917",
      mutedForeground: "#b09d95",
      border: "#322622",
      primary: "#fb923c",
      primaryForeground: "#110d0c",
      secondary: "#332119",
      secondaryForeground: "#ffedd5",
      success: "#4ade80",
      warning: "#fbbf24",
      danger: "#f87171",
      focusRing: "#fb923c",
    },
  },
  {
    id: "arctic-blue",
    name: "Arctic Blue",
    tagline: "Crisp cool slate & precision sky blue for long coding sessions",
    previewSwatches: ["#08121a", "#0ea5e9", "#e0f2fe"],
    light: {
      background: "#f7fafc",
      surface: "#ffffff",
      surfaceElevated: "#edf4f9",
      foreground: "#0c1824",
      muted: "#edf4f9",
      mutedForeground: "#4a6176",
      border: "#d9e6f0",
      primary: "#0284c7",
      primaryForeground: "#ffffff",
      secondary: "#e0f2fe",
      secondaryForeground: "#0c4a6e",
      success: "#16a34a",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#0284c7",
    },
    dark: {
      background: "#071018",
      surface: "#0d1925",
      surfaceElevated: "#142434",
      foreground: "#f0f9ff",
      muted: "#12212f",
      mutedForeground: "#8aa7bf",
      border: "#1c3144",
      primary: "#38bdf8",
      primaryForeground: "#071018",
      secondary: "#132f45",
      secondaryForeground: "#e0f2fe",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#f87171",
      focusRing: "#38bdf8",
    },
  },
  {
    id: "rose-quartz",
    name: "Rose Quartz",
    tagline: "Plum-neutral surfaces tempered with understated rose quartz",
    previewSwatches: ["#140c12", "#e11d48", "#ffe4e6"],
    light: {
      background: "#fcf9fa",
      surface: "#ffffff",
      surfaceElevated: "#f7eff2",
      foreground: "#1f1219",
      muted: "#f7eff2",
      mutedForeground: "#6b5461",
      border: "#eadde2",
      primary: "#be123c",
      primaryForeground: "#ffffff",
      secondary: "#ffe4e6",
      secondaryForeground: "#881337",
      success: "#16a34a",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#be123c",
    },
    dark: {
      background: "#110a0f",
      surface: "#1a1017",
      surfaceElevated: "#251721",
      foreground: "#fff1f2",
      muted: "#22151e",
      mutedForeground: "#b395a7",
      border: "#34202e",
      primary: "#fb7185",
      primaryForeground: "#110a0f",
      secondary: "#361826",
      secondaryForeground: "#ffe4e6",
      success: "#4ade80",
      warning: "#fbbf24",
      danger: "#f87171",
      focusRing: "#fb7185",
    },
  },
  {
    id: "solar-gold",
    name: "Solar Gold",
    tagline: "Warm espresso dark and ivory light accented with solar amber",
    previewSwatches: ["#13100a", "#f59e0b", "#fef3c7"],
    light: {
      background: "#fcfbf7",
      surface: "#ffffff",
      surfaceElevated: "#f6f2e9",
      foreground: "#1c1810",
      muted: "#f6f2e9",
      mutedForeground: "#685e4b",
      border: "#e8e0cf",
      primary: "#b45309",
      primaryForeground: "#ffffff",
      secondary: "#fef3c7",
      secondaryForeground: "#78350f",
      success: "#15803d",
      warning: "#d97706",
      danger: "#dc2626",
      focusRing: "#b45309",
    },
    dark: {
      background: "#100d08",
      surface: "#19150d",
      surfaceElevated: "#241e12",
      foreground: "#fefce8",
      muted: "#211b10",
      mutedForeground: "#b3a588",
      border: "#332a19",
      primary: "#fbbf24",
      primaryForeground: "#100d08",
      secondary: "#332710",
      secondaryForeground: "#fef3c7",
      success: "#4ade80",
      warning: "#f59e0b",
      danger: "#f87171",
      focusRing: "#fbbf24",
    },
  },
];

export const DEFAULT_USER_THEME_SETTINGS: UserThemeSettings = {
  themeMode: "dark",
  palettePreset: "midnight-indigo",
  uiDensity: "comfortable",
  fontScale: "default",
  radiusStyle: "rounded",
  motionIntensity: "full",
  sidebarCollapsed: false,
  customLightTokens: null,
  customDarkTokens: null,
};

export function getPaletteById(id: PalettePresetId): CuratedPalette {
  if (id === "custom") return CURATED_PALETTES[0];
  return CURATED_PALETTES.find((p) => p.id === id) ?? CURATED_PALETTES[0];
}

export function resolveEffectiveTokens(
  settings: UserThemeSettings,
  systemPrefersDark: boolean
): { tokens: ThemeTokens; isDark: boolean; isAmoled: boolean } {
  const isAmoled = settings.themeMode === "amoled";
  const isDark =
    settings.themeMode === "dark" ||
    settings.themeMode === "amoled" ||
    (settings.themeMode === "system" && systemPrefersDark);

  const preset = getPaletteById(settings.palettePreset);
  const base = isDark ? { ...preset.dark } : { ...preset.light };
  const custom = isDark ? settings.customDarkTokens : settings.customLightTokens;
  const merged = custom ? { ...base, ...custom } : base;

  if (isAmoled) {
    merged.background = "#000000";
    merged.surface = "#08090c";
    merged.surfaceElevated = "#111319";
    merged.muted = "#0e1015";
    merged.border = "#1d2029";
  }

  return { tokens: merged, isDark, isAmoled };
}

export function applyThemeSettingsToDocument(
  settings: UserThemeSettings,
  systemPrefersDark: boolean
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const { tokens, isDark, isAmoled } = resolveEffectiveTokens(settings, systemPrefersDark);

  root.classList.toggle("dark", isDark);
  root.classList.toggle("amoled", isAmoled);
  root.dataset.palette = settings.palettePreset;
  root.dataset.density = settings.uiDensity;
  root.dataset.fontScale = settings.fontScale;
  root.dataset.radiusStyle = settings.radiusStyle;
  root.dataset.motion = settings.motionIntensity;

  const entries: Array<[string, string]> = [
    ["--background", tokens.background],
    ["--surface", tokens.surface],
    ["--surface-elevated", tokens.surfaceElevated],
    ["--card", tokens.surface],
    ["--popover", tokens.surfaceElevated],
    ["--foreground", tokens.foreground],
    ["--card-foreground", tokens.foreground],
    ["--popover-foreground", tokens.foreground],
    ["--muted", tokens.muted],
    ["--muted-foreground", tokens.mutedForeground],
    ["--border", tokens.border],
    ["--input", tokens.border],
    ["--primary", tokens.primary],
    ["--primary-foreground", tokens.primaryForeground],
    ["--secondary", tokens.secondary],
    ["--secondary-foreground", tokens.secondaryForeground],
    ["--accent", tokens.secondary],
    ["--accent-foreground", tokens.secondaryForeground],
    ["--success", tokens.success],
    ["--warning", tokens.warning],
    ["--danger", tokens.danger],
    ["--destructive", tokens.danger],
    ["--destructive-foreground", "#ffffff"],
    ["--ring", tokens.focusRing],
    ["--focus-ring", tokens.focusRing],
    ["--radius", settings.radiusStyle === "sharp" ? "0.25rem" : "0.55rem"],
  ];

  for (const [k, v] of entries) {
    root.style.setProperty(k, v);
  }
}

export type {
  ThemeMode,
  PalettePresetId,
  ThemeTokens,
  UiDensity,
  FontScale,
  RadiusStyle,
  MotionIntensity,
  UserThemeSettings,
};
