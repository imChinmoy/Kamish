"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface VelocityTiltProps {
  children: React.ReactNode;
  maxAngle?: number;
  className?: string;
}

/** Selective low-angle pointer-velocity tilt using rAF DOM transforms (zero mousemove rerenders). */
export function VelocityTilt({
  children,
  maxAngle = 4.5,
  className,
}: VelocityTiltProps) {
  const { reducedMotion } = useKamishTheme();
  const [isTouch, setIsTouch] = React.useState(false);
  const lastRef = React.useRef<{ x: number; y: number; t: number } | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const elRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      setIsTouch(window.matchMedia("(pointer: coarse)").matches);
    }
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const enabled = !reducedMotion && !isTouch;

  return (
    <div
      ref={elRef}
      onMouseMove={(e) => {
        if (!enabled || !elRef.current) return;
        const clientX = e.clientX;
        const clientY = e.clientY;
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(() => {
          const el = elRef.current;
          if (!el) return;
          const rect = el.getBoundingClientRect();
          const normX = ((clientX - rect.left) / rect.width) * 2 - 1;
          const normY = ((clientY - rect.top) / rect.height) * 2 - 1;

          let velocityBoost = 1;
          const now = performance.now();
          if (lastRef.current && now - lastRef.current.t > 0) {
            const dist = Math.hypot(clientX - lastRef.current.x, clientY - lastRef.current.y);
            const speed = dist / (now - lastRef.current.t);
            velocityBoost = Math.min(1.25, Math.max(0.85, 0.9 + speed * 0.2));
          }
          lastRef.current = { x: clientX, y: clientY, t: now };

          const clamp = (val: number) => Math.max(-maxAngle, Math.min(maxAngle, val));
          const rx = clamp(-normY * maxAngle * 0.75 * velocityBoost);
          const ry = clamp(normX * maxAngle * velocityBoost);
          el.style.transition = "transform 90ms linear";
          el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        });
      }}
      onMouseLeave={() => {
        lastRef.current = null;
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        if (elRef.current) {
          elRef.current.style.transition = "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
          elRef.current.style.transform = enabled
            ? "perspective(900px) rotateX(0deg) rotateY(0deg)"
            : "";
        }
      }}
      className={cn(enabled && "will-change-transform", className)}
    >
      {children}
    </div>
  );
}
