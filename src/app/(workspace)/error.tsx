"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <div className="kamish-clay border border-border/85 bg-surface p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger)]/15 text-[var(--danger)]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="type-section">Something interrupted this workspace view</h2>
          <p className="type-secondary text-xs">
            Your saved study progress is safe in PostgreSQL. Retry loading the route or return to Home.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <Button onClick={reset} size="sm">
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/home">Go to Home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
