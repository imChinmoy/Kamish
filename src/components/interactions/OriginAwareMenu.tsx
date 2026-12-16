"use client";

import * as React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

export interface OriginMenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

interface OriginAwareMenuProps {
  trigger: React.ReactNode;
  items: OriginMenuItem[];
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  label?: string;
}

/** Accessible origin-aware menu built on Radix DropdownMenu with collision detection & directional scale origin. */
export function OriginAwareMenu({
  trigger,
  items,
  align = "end",
  side = "bottom",
  label,
}: OriginAwareMenuProps) {
  const { reducedMotion } = useKamishTheme();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            "z-50 min-w-[12.5rem] overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none",
            !reducedMotion &&
              "origin-[var(--radix-dropdown-menu-content-transform-origin)] transition-all duration-150 data-[state=open]:scale-100 data-[state=open]:opacity-100 data-[state=closed]:scale-95 data-[state=closed]:opacity-0"
          )}
        >
          {label ? (
            <DropdownMenu.Label className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </DropdownMenu.Label>
          ) : null}
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.id}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={cn(
                "flex cursor-pointer select-none items-start gap-2.5 rounded-sm px-2.5 py-2 text-xs outline-none transition-colors focus:bg-surface-elevated data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
                item.danger
                  ? "text-[var(--danger)] focus:bg-[var(--danger)]/10"
                  : "text-foreground"
              )}
            >
              {item.icon ? <span className="mt-0.5 shrink-0">{item.icon}</span> : null}
              <div className="min-w-0 flex-1">
                <div className="font-medium leading-tight">{item.label}</div>
                {item.description ? (
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {item.description}
                  </div>
                ) : null}
              </div>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
