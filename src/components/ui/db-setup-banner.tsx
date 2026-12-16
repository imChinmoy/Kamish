import { Database } from "lucide-react";

export function DbSetupBanner() {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm">
      <div className="flex items-start gap-3">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">
            PostgreSQL connection password needed
          </p>
          <p className="text-muted-foreground">
            Replace <code className="rounded bg-muted px-1 py-0.5 text-xs">[YOUR-PASSWORD]</code> in{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.local</code> for{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">DATABASE_URL</code> and{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">DIRECT_URL</code>, then run{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">npm run db:migrate && npm run db:seed</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
