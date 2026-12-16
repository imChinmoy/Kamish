"use client";

import * as React from "react";
import {
  DEFAULT_USER_THEME_SETTINGS,
  applyThemeSettingsToDocument,
} from "@/lib/theme/palettes";
import type { UserThemeSettings } from "@/types/kamish";

const STORAGE_KEY = "kamish:theme-settings:v1";

interface KamishThemeContextValue {
  settings: UserThemeSettings;
  isDark: boolean;
  reducedMotion: boolean;
  updateSettings: (
    patch: Partial<UserThemeSettings>,
    options?: { persistServer?: boolean }
  ) => void;
  resetThemeSettings: () => void;
}

const KamishThemeContext = React.createContext<KamishThemeContextValue>({
  settings: DEFAULT_USER_THEME_SETTINGS,
  isDark: true,
  reducedMotion: false,
  updateSettings: () => {},
  resetThemeSettings: () => {},
});

export function useKamishTheme() {
  return React.useContext(KamishThemeContext);
}

export function KamishThemeProvider({
  initialSettings,
  children,
}: {
  initialSettings?: Partial<UserThemeSettings> | null;
  children: React.ReactNode;
}) {
  const [settings, setSettings] = React.useState<UserThemeSettings>(() => ({
    ...DEFAULT_USER_THEME_SETTINGS,
    ...(initialSettings ?? {}),
  }));
  const [systemPrefersDark, setSystemPrefersDark] = React.useState(true);
  const [osReducedMotion, setOsReducedMotion] = React.useState(false);

  // Sync from localStorage on mount when user hasn't supplied server overrides or to pick up instant prefs
  React.useEffect(() => {
    const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemPrefersDark(mqDark.matches);
    setOsReducedMotion(mqMotion.matches);

    if (!initialSettings) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<UserThemeSettings>;
          setSettings((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore storage errors
      }
    }

    const onDarkChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mqDark.addEventListener("change", onDarkChange);
    mqMotion.addEventListener("change", onMotionChange);
    return () => {
      mqDark.removeEventListener("change", onDarkChange);
      mqMotion.removeEventListener("change", onMotionChange);
    };
  }, [initialSettings]);

  React.useEffect(() => {
    applyThemeSettingsToDocument(settings, systemPrefersDark);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings, systemPrefersDark]);

  const updateSettings = React.useCallback(
    (patch: Partial<UserThemeSettings>, options?: { persistServer?: boolean }) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (options?.persistServer !== false) {
          void fetch("/api/theme", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          }).catch(() => {});
        }
        return next;
      });
    },
    []
  );

  const resetThemeSettings = React.useCallback(() => {
    updateSettings(DEFAULT_USER_THEME_SETTINGS, { persistServer: true });
  }, [updateSettings]);

  const isDark =
    settings.themeMode === "dark" ||
    settings.themeMode === "amoled" ||
    (settings.themeMode === "system" && systemPrefersDark);

  const reducedMotion = osReducedMotion || settings.motionIntensity === "reduced";

  return (
    <KamishThemeContext.Provider
      value={{
        settings,
        isDark,
        reducedMotion,
        updateSettings,
        resetThemeSettings,
      }}
    >
      {children}
    </KamishThemeContext.Provider>
  );
}
