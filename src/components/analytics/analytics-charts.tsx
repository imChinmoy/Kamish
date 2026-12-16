"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const DIFF_COLORS = ["#10b981", "#3b82f6", "#f59e0b"];

export function AnalyticsCharts({
  weeklyPerformance,
  diffChartData,
}: {
  weeklyPerformance: Array<{
    sprintLabel: string;
    plannedHours: number;
    actualHours: number;
  }>;
  diffChartData: Array<{ name: string; value: number }>;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Planned vs. actual study hours per sprint
          </CardTitle>
        </CardHeader>
        <CardContent>
          {weeklyPerformance.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">
              Generate a study plan to see sprint comparisons.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyPerformance}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="sprintLabel" fontSize={12} />
                  <YAxis fontSize={12} unit="h" />
                  <RechartsTooltip />
                  <Bar
                    dataKey="plannedHours"
                    name="Planned (h)"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="actualHours"
                    name="Actual (h)"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Practice difficulty distribution</CardTitle>
        </CardHeader>
        <CardContent>
          {diffChartData.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">
              Log practice problems to see your difficulty breakdown.
            </p>
          ) : (
            <div className="flex h-64 items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={diffChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {diffChartData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={DIFF_COLORS[index % DIFF_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
