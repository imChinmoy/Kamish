"use client";

import * as React from "react";
import { Rive, RuntimeLoader, useRive } from "@rive-app/react-canvas";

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

export function KamishLogoCanvas({
  paused,
  onReady,
}: {
  paused: boolean;
  onReady: () => void;
}) {
  ensureLocalWasm();

  const { rive, RiveComponent } = useRive({
    src: "/rive/kamish-logo.riv",
    artboard: "KamishLogo",
    animations: "idle",
    autoplay: !paused,
    onLoad: onReady,
  });

  React.useEffect(() => {
    if (!rive) return;
    if (paused) {
      rive.pause();
    } else {
      rive.play("idle");
    }
  }, [rive, paused]);

  React.useEffect(() => {
    return () => {
      try {
        rive?.cleanup?.();
      } catch {
        // ignore cleanup errors on fast unmount
      }
    };
  }, [rive]);

  return <RiveComponent className="h-full w-full" />;
}
