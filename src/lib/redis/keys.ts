import crypto from "node:crypto";

export const CACHE_VERSION = "v1";
const PREFIX = `kamish:${CACHE_VERSION}`;

export function hashIdentifier(raw: string): string {
  return crypto
    .createHash("sha256")
    .update(raw.trim().toLowerCase())
    .digest("hex")
    .slice(0, 20);
}

export const RedisKeys = {
  // Public catalog keys
  catalogSubjects: () => `${PREFIX}:catalog:subjects`,
  catalogRoadmaps: () => `${PREFIX}:catalog:roadmaps`,
  roadmapDetail: (slug: string) => `${PREFIX}:roadmap:${slug.toLowerCase()}`,
  catalogExplore: () => `${PREFIX}:catalog:explore`,
  catalogChallenges: (dateIso: string) => `${PREFIX}:catalog:challenges:${dateIso}`,
  catalogAchievements: () => `${PREFIX}:catalog:achievements`,
  searchCatalog: (query: string) => `${PREFIX}:search:${hashIdentifier(query)}`,

  // Private per-user keys (strictly scoped by Supabase Auth userId)
  userProfile: (userId: string) => `${PREFIX}:user:${userId}:profile`,
  userPreferences: (userId: string) => `${PREFIX}:user:${userId}:preferences`,
  userHome: (userId: string) => `${PREFIX}:user:${userId}:home`,
  userDashboard: (userId: string) => `${PREFIX}:user:${userId}:dashboard`,
  userProgress: (userId: string) => `${PREFIX}:user:${userId}:progress`,
  userAnalytics: (userId: string) => `${PREFIX}:user:${userId}:analytics`,
  userGrounding: (userId: string) => `${PREFIX}:user:${userId}:grounding`,
  userRoadmaps: (userId: string) => `${PREFIX}:user:${userId}:roadmaps`,

  // Rate limits & distributed locks
  rateLimit: (route: string, identifier: string) =>
    `${PREFIX}:ratelimit:${route}:${identifier}`,
  lock: (resource: string) => `${PREFIX}:lock:${resource}`,
  aiJob: (userId: string, jobId: string) => `${PREFIX}:ai:${userId}:${jobId}`,
} as const;
