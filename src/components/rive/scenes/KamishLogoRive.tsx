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
            <linearGradient id={`${gradId}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="55%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
            <linearGradient id={`${gradId}-k`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A3E635" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <rect
            x="1.5"
            y="1.5"
            width="61"
            height="61"
            rx="17"
            fill={`url(#${gradId}-bg)`}
            stroke="rgba(163,230,53,0.48)"
            strokeWidth="2"
          />
          <circle
            cx="32"
            cy="32"
            r="22"
            fill="none"
            stroke="rgba(56,189,248,0.34)"
            strokeWidth="1.5"
          />
          <circle cx="54" cy="32" r="3" fill="#A3E635" />
          <rect x="19" y="16" width="7.5" height="32" rx="3.5" fill="#FFFFFF" />
          <path d="M28.5 32 L43 16 L50.5 16 L36.5 32 L50.5 48 L43 48 Z" fill={`url(#${gradId}-k)`} />
        </svg>
      ) : null}

      {shouldRenderRive ? (
        <div
          className={cn(
            "absolute inset-0",
            loaded ? "opacity-100" : "opacity-0"
          )}
        >
          <LazyKamishLogoCanvas paused={paused} onReady={() => setLoaded(true)} />
        </div>
      ) : null}
    </div>
  );
}
