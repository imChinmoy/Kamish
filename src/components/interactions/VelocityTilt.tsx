"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface VelocityTiltProps {
  children: React.ReactNode;
  maxAngle?: number;
  className?: string;
}

/** Selective low-angle pointer-velocity tilt for featured showcase & achievement cards. */
export function VelocityTilt({
  children,
  maxAngle = 4.5,
  className,
}: VelocityTiltProps) {
  const { reducedMotion } = useKamishTheme();
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0 });
  const lastRef = React.useRef<{ x: number; y: number; t: number } | null>(null);
  const elRef = React.useRef<HTMLDivElement>(null);

  const isTouch =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches;

  const enabled = !reducedMotion && !isTouch;

  return (
    <div
      ref={elRef}
      onMouseMove={(e) => {
        if (!enabled || !elRef.current) return;
        const rect = elRef.current.getBoundingClientRect();
        const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;

        let velocityBoost = 1;
        const now = performance.now();
        if (lastRef.current && now - lastRef.current.t > 0) {
          const dist = Math.hypot(e.clientX - lastRef.current.x, e.clientY - lastRef.current.y);
          const speed = dist / (now - lastRef.current.t);
          velocityBoost = Math.min(1.25, Math.max(0.85, 0.9 + speed * 0.2));
        }
        lastRef.current = { x: e.clientX, y: e.clientY, t: now };

        const clamp = (val: number) => Math.max(-maxAngle, Math.min(maxAngle, val));
        setTilt({
          rx: clamp(-normY * maxAngle * 0.75 * velocityBoost),
          ry: clamp(normX * maxAngle * velocityBoost),
        });
      }}
      onMouseLeave={() => {
        lastRef.current = null;
        setTilt({ rx: 0, ry: 0 });
      }}
      className={cn("will-change-transform", className)}
      style={{
        transform: enabled
          ? `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`
          : undefined,
        transition:
          tilt.rx === 0 && tilt.ry === 0
            ? "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "transform 90ms linear",
      }}
    >
      {children}
    </div>
  );
}
