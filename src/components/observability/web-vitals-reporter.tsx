"use client";

import { useReportWebVitals } from "next/web-vitals";

export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (
      metric.name !== "LCP" &&
      metric.name !== "INP" &&
      metric.name !== "CLS" &&
      metric.name !== "FCP" &&
      metric.name !== "TTFB"
    ) {
      return;
    }

    const payload = JSON.stringify({
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      path: typeof window !== "undefined" ? window.location.pathname : "/",
    });

    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/vitals", new Blob([payload], { type: "application/json" }));
    }
  });

  return null;
}
