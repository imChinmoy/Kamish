"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import { cn } from "@/lib/utils";

const LazyKamishLogoCanvas = dynamic(
  () => import("./KamishLogoCanvas").then((mod) => mod.KamishLogoCanvas),
  { ssr: false }
);

export function KamishLogoRive({
  size = 30,
  className,
  animate = true,
}: {
  size?: number;
  className?: string;
  animate?: boolean;
}) {
  const { reducedMotion } = useKamishTheme();
  const gradId = React.useId();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [inView, setInView] = React.useState(false);
  const [tabHidden, setTabHidden] = React.useState(false);
  const [mountedCanvas, setMountedCanvas] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = Boolean(entry?.isIntersecting);
        setInView(visible);
        if (visible) {
          setMountedCanvas(true);
        }
      },
      { rootMargin: "40px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const shouldRenderRive = animate && !reducedMotion && mountedCanvas;
  const paused = reducedMotion || !inView || tabHidden;

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className={cn(
        "relative shrink-0 overflow-hidden rounded-[var(--radius-sm)] shadow-[var(--clay-shadow)]",
        className
      )}
      aria-label="KAMISH Logo"
    >
      {!loaded ? (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="var(--secondary)" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />
          <rect x="19" y="16" width="7" height="32" rx="3.5" fill="#ffffff" />
          <path d="M28 32 L42 16 L49 16 L36 32 L49 48 L42 48 Z" fill="#e0e7ff" />
        </svg>
      ) : null}

      {shouldRenderRive ? (
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0"
          )}
        >
          <LazyKamishLogoCanvas paused={paused} onReady={() => setLoaded(true)} />
        </div>
      ) : null}
    </div>
  );
}
