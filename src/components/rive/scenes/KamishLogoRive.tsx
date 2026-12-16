"use client";

import * as React from "react";
import { Rive, RuntimeLoader, useRive } from "@rive-app/react-canvas";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import { cn } from "@/lib/utils";

let wasmConfigured = false;
function ensureLocalWasm() {
  if (!wasmConfigured && typeof window !== "undefined") {
    RuntimeLoader.setWasmUrl("/rive/rive.wasm");
    Rive.suppressDeprecationWarnings = [
      "animations-param",
      "animation-names",
      "names-array",
    ];
    wasmConfigured = true;
  }
}

export function KamishLogoRive({
  size = 30,
  className,
}: {
  size?: number;
  className?: string;
}) {
  ensureLocalWasm();
  const { reducedMotion } = useKamishTheme();
  const [loaded, setLoaded] = React.useState(false);

  const { rive, RiveComponent } = useRive({
    src: "/rive/kamish-logo.riv",
    artboard: "KamishLogo",
    animations: "idle",
    autoplay: !reducedMotion,
    onLoad: () => setLoaded(true),
  });

  React.useEffect(() => {
    if (!rive) return;
    if (reducedMotion) {
      rive.pause();
    } else {
      rive.play("idle");
    }
  }, [rive, reducedMotion]);

  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        "relative shrink-0 overflow-hidden rounded-[var(--radius-sm)] shadow-[var(--clay-shadow)]",
        className
      )}
      aria-label="KAMISH Logo"
    >
      {!loaded ? (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <defs>
            <linearGradient id="k-logo-fb" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="var(--secondary)" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill="url(#k-logo-fb)" />
          <rect x="19" y="16" width="7" height="32" rx="3.5" fill="#ffffff" />
          <path d="M28 32 L42 16 L49 16 L36 32 L49 48 L42 48 Z" fill="#e0e7ff" />
        </svg>
      ) : null}
      <RiveComponent
        className={cn(
          "h-full w-full transition-opacity duration-200",
          loaded ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
}
