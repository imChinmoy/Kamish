"use client";

import * as React from "react";
import { Laptop, Moon, Sparkles, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OriginAwareMenu } from "@/components/interactions";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import type { ThemeMode } from "@/types/kamish";

const MODE_LABELS: Array<{ mode: ThemeMode; label: string; description: string }> = [
  { mode: "light", label: "Light", description: "Crisp daylight workspace" },
  { mode: "dark", label: "Dark", description: "Balanced slate contrast" },
  { mode: "amoled", label: "AMOLED Dark", description: "True #000 OLED canvas" },
  { mode: "system", label: "System", description: "Follow OS preference" },
];

export function ThemeToggle() {
  const { settings, isDark, updateSettings } = useKamishTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <OriginAwareMenu
      align="end"
      label="Theme Mode"
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Switch theme mode"
          title={`Theme: ${settings.themeMode}`}
          className="h-9 w-9 rounded-[var(--radius-md)] border border-border/80 bg-surface-elevated/80 text-muted-foreground shadow-[var(--clay-shadow)] hover:border-primary/40 hover:text-foreground"
        >
          {!mounted ? (
            <Moon className="h-4 w-4" />
          ) : settings.themeMode === "amoled" ? (
            <Sparkles className="h-4 w-4 text-primary" />
          ) : isDark ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </Button>
      }
      items={MODE_LABELS.map((item) => ({
        id: item.mode,
        label: item.mode === settings.themeMode ? `${item.label} ✓` : item.label,
        description: item.description,
        icon:
          item.mode === "light" ? (
            <Sun className="h-3.5 w-3.5" />
          ) : item.mode === "system" ? (
            <Laptop className="h-3.5 w-3.5" />
          ) : item.mode === "amoled" ? (
            <Sparkles className="h-3.5 w-3.5 text-primary" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          ),
        onSelect: () => updateSettings({ themeMode: item.mode }),
      }))}
    />
  );
}
