"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { sanitizeRedirectPath } from "@/lib/security";

interface OAuthProvidersProps {
  nextPath?: string;
  mode?: "signin" | "signup";
}

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

function GitHubLogo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" r="11" fill="#24292F" />
      <path
        fill="#FFFFFF"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 4.5C7.85 4.5 4.5 7.86 4.5 12.02c0 3.33 2.15 6.14 5.13 7.14.37.07.51-.16.51-.36 0-.18-.01-.77-.01-1.39-1.88.35-2.37-.46-2.52-.88-.09-.22-.45-.88-.77-1.06-.26-.14-.63-.49-.01-.5.59-.01 1.01.55 1.15.77.67 1.13 1.74.81 2.17.62.07-.49.26-.82.47-1.01-1.66-.19-3.4-.83-3.4-3.7 0-.82.29-1.49.77-2.01-.08-.19-.34-.96.07-2 0 0 .63-.2 2.06.77a7.1 7.1 0 0 1 3.76 0c1.43-.97 2.06-.77 2.06-.77.41 1.04.15 1.81.07 2 .48.52.77 1.19.77 2.01 0 2.88-1.75 3.51-3.42 3.7.27.23.51.68.51 1.38 0 1-.01 1.8-.01 2.05 0 .2.14.43.51.36 2.98-1 5.13-3.82 5.13-7.14C19.5 7.86 16.15 4.5 12 4.5z"
      />
    </svg>
  );
}

export function OAuthProviders({ nextPath = "/home", mode = "signin" }: OAuthProvidersProps) {
  const [loadingProvider, setLoadingProvider] = React.useState<"google" | "github" | null>(null);

  async function handleOAuth(provider: "google" | "github") {
    setLoadingProvider(provider);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeNext = sanitizeRedirectPath(nextPath, "/home");
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          queryParams:
            provider === "google"
              ? {
                  access_type: "offline",
                  prompt: "select_account",
                }
              : undefined,
        },
      });

      if (error) {
        toast.error(error.message || `Could not start ${provider} sign-in.`);
        setLoadingProvider(null);
      }
    } catch {
      toast.error("Unable to connect to authentication provider right now.");
      setLoadingProvider(null);
    }
  }

  const verb = mode === "signup" ? "Continue with" : "Continue with";

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          disabled={loadingProvider !== null}
          onClick={() => handleOAuth("google")}
          className="h-10 w-full justify-center gap-2.5 rounded-[var(--radius-md)] border-border/80 bg-surface-elevated/80 font-medium shadow-[var(--clay-shadow-sm)] transition-all hover:-translate-y-0.5 hover:bg-surface-elevated"
        >
          {loadingProvider === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <GoogleLogo className="h-4 w-4 shrink-0" />
          )}
          <span>{verb} Google</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={loadingProvider !== null}
          onClick={() => handleOAuth("github")}
          className="h-10 w-full justify-center gap-2.5 rounded-[var(--radius-md)] border-border/80 bg-surface-elevated/80 font-medium shadow-[var(--clay-shadow-sm)] transition-all hover:-translate-y-0.5 hover:bg-surface-elevated"
        >
          {loadingProvider === "github" ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <GitHubLogo className="h-4 w-4 shrink-0" />
          )}
          <span>{verb} GitHub</span>
        </Button>
      </div>

      <div className="relative py-1.5">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <span className="w-full border-t border-border/70" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
          <span className="bg-card px-2.5 text-muted-foreground">or continue with email</span>
        </div>
      </div>
    </div>
  );
}
