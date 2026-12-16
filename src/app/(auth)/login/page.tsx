"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { KamishLogoRive } from "@/components/rive/scenes/KamishLogoRive";
import { OAuthProviders } from "@/components/auth/oauth-providers";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { sanitizeRedirectPath } from "@/lib/security";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

type LoginValues = z.infer<typeof LoginSchema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), "/home");
  const authError = searchParams.get("error");
  const authErrorDesc = searchParams.get("error_description");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (authError) {
      toast.error(
        authErrorDesc ||
          "Sign-in could not be completed. Please try again or configure OAuth in Supabase."
      );
    }
  }, [authError, authErrorDesc]);

  const form = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Welcome back");
      router.push(sanitizeRedirectPath(nextPath, "/home"));
      router.refresh();
    } catch {
      toast.error("Unable to sign in right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2.5">
          <KamishLogoRive size={34} />
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight leading-none">KAMISH</span>
            <span className="text-[11px] text-muted-foreground">Developer OS</span>
          </div>
        </div>
        <CardTitle className="text-xl">Sign in to your workspace</CardTitle>
        <CardDescription>
          Continue your preparation roadmap, sprints, and study timer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <OAuthProviders nextPath={nextPath} mode="signin" />

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/reset-password"
                className="text-xs text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Sign in
          </Button>
        </form>

        <div className="mt-5 space-y-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          <p>
            New to Planly?{" "}
            <Link
              href={`/signup?next=${encodeURIComponent(nextPath)}`}
              className="font-medium text-primary hover:underline"
            >
              Create an account
            </Link>
          </p>
          <p>
            <Link href="/planly" className="hover:underline">
              Back to Planly overview
            </Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <React.Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
