"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";

export function SprintPerformanceChart({
  data,
}: {
  data: Array<{ day: string; Planned: number; Actual: number }>;
}) {
  return (
    <div className="h-64 w-full pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
          <XAxis dataKey="day" fontSize={12} />
          <YAxis fontSize={12} unit="m" />
          <RechartsTooltip />
          <Bar dataKey="Planned" fill="#94a3b8" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Actual" fill="#2563eb" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
