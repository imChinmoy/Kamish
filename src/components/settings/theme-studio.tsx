"use client";

import * as React from "react";
import { Check, Palette, Save } from "lucide-react";
import {
  CURATED_PALETTES,
  DEFAULT_USER_THEME_SETTINGS,
  getPaletteById,
} from "@/lib/theme/palettes";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import {
  ButtonToProgress,
  HoldToConfirm,
  TapPillGlide,
  ToggleSquash,
} from "@/components/interactions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  FontScale,
  MotionIntensity,
  RadiusStyle,
  ThemeMode,
  ThemeTokens,
  UiDensity,
} from "@/types/kamish";
import { toast } from "sonner";

const TOKEN_FIELDS: Array<{ key: keyof ThemeTokens; label: string }> = [
  { key: "primary", label: "Primary Accent" },
  { key: "secondary", label: "Secondary Accent" },
  { key: "background", label: "Background" },
  { key: "surface", label: "Surface" },
  { key: "foreground", label: "Text" },
  { key: "mutedForeground", label: "Muted Text" },
  { key: "border", label: "Border" },
  { key: "success", label: "Success" },
  { key: "warning", label: "Warning" },
  { key: "danger", label: "Error / Danger" },
];

export function ThemeStudio() {
  const { settings, isDark, updateSettings, resetThemeSettings } = useKamishTheme();
  const [themeName, setThemeName] = React.useState("My Custom Theme");

  const activePreset = getPaletteById(settings.palettePreset);
  const currentVariantTokens: ThemeTokens = {
    ...(isDark ? activePreset.dark : activePreset.light),
    ...((isDark ? settings.customDarkTokens : settings.customLightTokens) ?? {}),
  };

  function handleTokenChange(key: keyof ThemeTokens, hex: string) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    if (isDark) {
      updateSettings(
        {
          palettePreset: "custom",
          customDarkTokens: { ...(settings.customDarkTokens ?? {}), [key]: hex },
        },
        { persistServer: false }
      );
    } else {
      updateSettings(
        {
          palettePreset: "custom",
          customLightTokens: { ...(settings.customLightTokens ?? {}), [key]: hex },
        },
        { persistServer: false }
      );
    }
  }

  async function saveCustomTheme() {
    const res = await fetch("/api/theme", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        palettePreset: settings.palettePreset,
        themeMode: settings.themeMode,
        customLightTokens: settings.customLightTokens,
        customDarkTokens: settings.customDarkTokens,
        saveCustomThemeName: themeName.trim() || "My Custom Theme",
      }),
    });
    if (!res.ok) throw new Error("Failed to save custom theme.");
    toast.success(`Theme "${themeName}" saved to your profile`);
  }

  return (
    <div className="space-y-6">
      {/* Mode & Layout Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-primary" />
            Appearance, Density & Typography Scale
          </CardTitle>
          <CardDescription>
            Customize contrast mode, spacing density, text sizing, corner geometry, and motion intensity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium">Theme Mode</div>
              <div className="type-meta">Light, Dark, System, or pure black AMOLED Dark</div>
            </div>
            <TapPillGlide<ThemeMode>
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "amoled", label: "AMOLED" },
                { value: "system", label: "System" },
              ]}
              value={settings.themeMode}
              onChange={(themeMode) => updateSettings({ themeMode })}
              ariaLabel="Theme mode selector"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium">UI Density</div>
              <div className="type-meta">Adjust card padding and list spacing across screens</div>
            </div>
            <TapPillGlide<UiDensity>
              options={[
                { value: "compact", label: "Compact" },
                { value: "comfortable", label: "Comfortable" },
                { value: "spacious", label: "Spacious" },
              ]}
              value={settings.uiDensity}
              onChange={(uiDensity) => updateSettings({ uiDensity })}
              ariaLabel="UI density selector"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium">Font Scale</div>
              <div className="type-meta">Scales interface copy, code blocks, and dense problem panels</div>
            </div>
            <TapPillGlide<FontScale>
              options={[
                { value: "small", label: "Small" },
                { value: "default", label: "Default" },
                { value: "large", label: "Large" },
              ]}
              value={settings.fontScale}
              onChange={(fontScale) => updateSettings({ fontScale })}
              ariaLabel="Font scale selector"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium">Corner Style</div>
              <div className="type-meta">Soft rounded workspace or crisp architectural sharp edges</div>
            </div>
            <TapPillGlide<RadiusStyle>
              options={[
                { value: "rounded", label: "Rounded" },
                { value: "sharp", label: "Sharp" },
              ]}
              value={settings.radiusStyle}
              onChange={(radiusStyle) => updateSettings({ radiusStyle })}
              ariaLabel="Corner style selector"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium">Motion Intensity</div>
              <div className="type-meta">Controls micro-interactions and Rive motion pacing</div>
            </div>
            <TapPillGlide<MotionIntensity>
              options={[
                { value: "full", label: "Full" },
                { value: "subtle", label: "Subtle" },
                { value: "reduced", label: "Reduced" },
              ]}
              value={settings.motionIntensity}
              onChange={(motionIntensity) => updateSettings({ motionIntensity })}
              ariaLabel="Motion intensity selector"
            />
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4">
            <div>
              <div className="text-sm font-medium">Compact Sidebar Default</div>
              <div className="type-meta">Collapse desktop sidebar labels into compact icon mode</div>
            </div>
            <ToggleSquash
              checked={settings.sidebarCollapsed}
              onCheckedChange={(sidebarCollapsed) => updateSettings({ sidebarCollapsed })}
              label="Collapse sidebar by default"
            />
          </div>
        </CardContent>
      </Card>

      {/* Curated 8 Color Palettes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Curated Color Palettes</CardTitle>
          <CardDescription>
            Eight crafted developer themes with accessible light and dark variants.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CURATED_PALETTES.map((palette) => {
              const selected = settings.palettePreset === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() =>
                    updateSettings({
                      palettePreset: palette.id,
                      customLightTokens: null,
                      customDarkTokens: null,
                    })
                  }
                  className={cn(
                    "flex flex-col justify-between rounded-lg border p-3.5 text-left transition-all",
                    selected
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border bg-surface-elevated/40 hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {palette.previewSwatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-4 w-4 rounded-full border border-white/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {selected ? <Check className="h-4 w-4 text-primary" /> : null}
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-semibold text-foreground">{palette.name}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {palette.tagline}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Live Custom Token Builder */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Custom Theme Builder ({isDark ? "Dark" : "Light"} tokens)</CardTitle>
          <CardDescription>
            Fine-tune individual semantic tokens with live preview, save your theme, or reset cleanly.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {TOKEN_FIELDS.map((field) => {
              const value = currentVariantTokens[field.key];
              return (
                <label
                  key={field.key}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/50 px-3 py-2"
                >
                  <span className="text-xs font-medium text-foreground">{field.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-muted-foreground">{value}</span>
                    <input
                      type="color"
                      value={value}
                      onChange={(e) => handleTokenChange(field.key, e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                    />
                  </div>
                </label>
              );
            })}
          </div>

          {/* Live Preview Strip */}
          <div className="rounded-lg border border-border bg-background p-4">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Live Token Preview
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface p-3">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-foreground">
                  System Design & DSA Command Surface
                </div>
                <div className="text-xs text-muted-foreground">
                  Verify foreground legibility, borders, focus rings, and semantic status tones.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
                  Primary
                </span>
                <span className="rounded-md bg-[var(--success)]/15 px-2.5 py-1 text-xs font-medium text-[var(--success)]">
                  Passed
                </span>
                <span className="rounded-md bg-[var(--warning)]/15 px-2.5 py-1 text-xs font-medium text-[var(--warning)]">
                  Review
                </span>
                <span className="rounded-md bg-[var(--danger)]/15 px-2.5 py-1 text-xs font-medium text-[var(--danger)]">
                  Blocked
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={themeName}
                onChange={(e) => setThemeName(e.target.value)}
                className="h-9 w-52 text-xs"
                placeholder="Custom theme name"
              />
              <ButtonToProgress
                idleLabel="Save custom theme"
                runningLabel="Saving…"
                successLabel="Saved!"
                icon={<Save className="h-3.5 w-3.5" />}
                onAction={saveCustomTheme}
              />
            </div>

            <HoldToConfirm
              label="Hold to reset theme"
              holdingLabel="Resetting…"
              variant="warning"
              onConfirm={() => {
                resetThemeSettings();
                toast.success(
                  `Reset to ${DEFAULT_USER_THEME_SETTINGS.palettePreset} defaults`
                );
              }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
