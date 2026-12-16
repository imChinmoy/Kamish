import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { createSupabaseServerClient } from "./supabase-server";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { RedisKeys, cacheGetOrSet, cacheSet } from "@/lib/redis";

/**
 * Memoized per React server render so Layout + Page Share 1 Supabase Auth check.
 */
export const getAuthenticatedUser = cache(async (): Promise<User | null> => {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  } catch {
    return null;
  }
});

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

export const ensureProfileRecord = cache(async (user: User): Promise<void> => {
  const cached = await cacheGetOrSet(
    RedisKeys.userProfile(user.id),
    { ttlSeconds: 600, stampedeProtection: false },
    async () => {
      const existing = await db.query.profiles.findFirst({
        columns: {
          id: true,
          fullName: true,
          avatarUrl: true,
          bannerUrl: true,
        },
        where: eq(schema.profiles.id, user.id),
      });

      const oauthAvatarUrl =
        (typeof user.user_metadata?.avatar_url === "string" && user.user_metadata.avatar_url) ||
        (typeof user.user_metadata?.picture === "string" && user.user_metadata.picture) ||
        null;

      if (existing) {
        if (!existing.avatarUrl && oauthAvatarUrl) {
          await db
            .update(schema.profiles)
            .set({ avatarUrl: oauthAvatarUrl, updatedAt: new Date() })
            .where(eq(schema.profiles.id, user.id));
          return { ...existing, avatarUrl: oauthAvatarUrl };
        }
        return existing;
      }

      const email = user.email ?? `${user.id}@planly.local`;
      const fullName =
        (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
        (typeof user.user_metadata?.name === "string" && user.user_metadata.name) ||
        (typeof user.user_metadata?.user_name === "string" && user.user_metadata.user_name) ||
        email.split("@")[0] ||
        "Learner";

      await db.transaction(async (tx) => {
        await tx
          .insert(schema.profiles)
          .values({
            id: user.id,
            email,
            fullName,
            avatarUrl: oauthAvatarUrl,
          })
          .onConflictDoNothing();

        await tx
          .insert(schema.userPreferences)
          .values({
            userId: user.id,
          })
          .onConflictDoNothing();
      });

      return {
        id: user.id,
        fullName,
        avatarUrl: oauthAvatarUrl,
        bannerUrl: null,
      };
    }
  );

  if (!cached) {
    await cacheSet(RedisKeys.userProfile(user.id), { id: user.id }, 600);
  }
});
