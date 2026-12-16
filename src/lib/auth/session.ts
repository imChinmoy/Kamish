import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { createSupabaseServerClient } from "./supabase-server";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";

export async function getAuthenticatedUser(): Promise<User | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(nextPath = "/dashboard"): Promise<User> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (hasConfiguredDatabaseUrl()) {
    await ensureProfileRecord(user);
  }
  return user;
}

export async function ensureProfileRecord(user: User): Promise<void> {
  const existing = await db.query.profiles.findFirst({
    where: eq(schema.profiles.id, user.id),
  });
  const email = user.email ?? `${user.id}@planly.local`;
  const fullName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    email.split("@")[0] ||
    "Learner";

  if (!existing) {
    await db
      .insert(schema.profiles)
      .values({
        id: user.id,
        email,
        fullName,
      })
      .onConflictDoNothing();

    await db
      .insert(schema.userPreferences)
      .values({
        userId: user.id,
      })
      .onConflictDoNothing();
  }
}
