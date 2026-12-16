"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { useRiveContext, type RiveSceneId, type RiveStateInputs } from "./RiveProvider";

const LazyRiveCanvasRuntime = dynamic(
  () => import("./RiveLoader").then((m) => m.RiveCanvasRuntime),
  { ssr: false }
);

interface RiveSceneProps {
  sceneId: RiveSceneId;
  inputs: RiveStateInputs;
  fallback: (ctx: {
    inputs: RiveStateInputs;
    isVisible: boolean;
    reducedMotion: boolean;
    themeModeIndex: number;
  }) => React.ReactNode;
  className?: string;
  label: string;
}

/** Viewport-aware scene wrapper connecting @rive-app/react-canvas (when asset is available) or state-synced SVG fallback. */
export function RiveScene({
  sceneId,
  inputs,
  fallback,
  className,
  label,
}: RiveSceneProps) {
  const { assets, themeModeIndex, reducedMotion } = useRiveContext();
  const meta = assets[sceneId];
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = React.useState(true);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={label}
      className={cn("relative select-none", className)}
    >
      {meta?.available ? (
        <LazyRiveCanvasRuntime
          src={meta.src}
          stateMachine={meta.stateMachine}
          inputs={inputs}
          themeModeIndex={themeModeIndex}
          reducedMotion={reducedMotion}
          isVisible={isVisible}
          className="h-full w-full"
        />
      ) : (
        fallback({ inputs, isVisible, reducedMotion, themeModeIndex })
      )}
    </div>
  );
}
