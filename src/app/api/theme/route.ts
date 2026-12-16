import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ThemePreferencesPatchSchema } from "@/lib/validations/kamish";
import { invalidateUserPreferencesCaches } from "@/lib/redis";
import { assertSameOrigin } from "@/lib/security";
import { DEFAULT_USER_THEME_SETTINGS } from "@/lib/theme/palettes";
import type { ThemeMode } from "@/types/kamish";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user || !hasConfiguredDatabaseUrl()) {
    return NextResponse.json({ settings: DEFAULT_USER_THEME_SETTINGS, customThemes: [] });
  }

  try {
    await ensureProfileRecord(user);
    const [prefs, themes] = await Promise.all([
      db.query.userPreferences.findFirst({
        where: eq(schema.userPreferences.userId, user.id),
      }),
      db
        .select()
        .from(schema.customThemes)
        .where(eq(schema.customThemes.userId, user.id)),
    ]);

    const activeCustom = themes.find((t) => t.isActive) ?? themes[0] ?? null;

    return NextResponse.json({
      settings: {
        themeMode: prefs?.themeMode ?? DEFAULT_USER_THEME_SETTINGS.themeMode,
        palettePreset: prefs?.palettePreset ?? DEFAULT_USER_THEME_SETTINGS.palettePreset,
        uiDensity: prefs?.uiDensity ?? DEFAULT_USER_THEME_SETTINGS.uiDensity,
        fontScale: prefs?.fontScale ?? DEFAULT_USER_THEME_SETTINGS.fontScale,
        radiusStyle: prefs?.radiusStyle ?? DEFAULT_USER_THEME_SETTINGS.radiusStyle,
        motionIntensity: prefs?.motionIntensity ?? DEFAULT_USER_THEME_SETTINGS.motionIntensity,
        sidebarCollapsed: prefs?.sidebarCollapsed ?? false,
        customLightTokens: activeCustom?.lightTokens ?? null,
        customDarkTokens: activeCustom?.darkTokens ?? null,
      },
      customThemes: themes,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load theme settings.");
  }
}

export async function PATCH(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    // Allow guest usage via localStorage without spamming 401 errors on theme toggles
    return NextResponse.json({ persisted: "client_only" });
  }
  if (!hasConfiguredDatabaseUrl()) {
    return NextResponse.json({ persisted: "client_only" });
  }

  try {
    await ensureProfileRecord(user);
    const body = await request.json();
    const parsed = ThemePreferencesPatchSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const data = parsed.data;

    await db.transaction(async (tx) => {
      const prefUpdates: Record<string, unknown> = { updatedAt: new Date() };
      if (data.themeMode !== undefined) prefUpdates.themeMode = data.themeMode;
      if (data.palettePreset !== undefined) prefUpdates.palettePreset = data.palettePreset;
      if (data.uiDensity !== undefined) prefUpdates.uiDensity = data.uiDensity;
      if (data.fontScale !== undefined) prefUpdates.fontScale = data.fontScale;
      if (data.radiusStyle !== undefined) prefUpdates.radiusStyle = data.radiusStyle;
      if (data.motionIntensity !== undefined) prefUpdates.motionIntensity = data.motionIntensity;
      if (data.sidebarCollapsed !== undefined) prefUpdates.sidebarCollapsed = data.sidebarCollapsed;

      const existingPrefs = await tx.query.userPreferences.findFirst({
        where: eq(schema.userPreferences.userId, user.id),
      });

      if (existingPrefs) {
        await tx
          .update(schema.userPreferences)
          .set(prefUpdates)
          .where(eq(schema.userPreferences.userId, user.id));
      } else {
        await tx.insert(schema.userPreferences).values({
          userId: user.id,
          ...(prefUpdates as Record<string, never>),
        });
      }

      if (data.themeMode !== undefined) {
        const mappedProfileTheme: "light" | "dark" | "system" =
          data.themeMode === "amoled" ? "dark" : (data.themeMode as Exclude<ThemeMode, "amoled">);
        await tx
          .update(schema.profiles)
          .set({ themePreference: mappedProfileTheme, updatedAt: new Date() })
          .where(eq(schema.profiles.id, user.id));
      }

      if (
        data.customLightTokens !== undefined ||
        data.customDarkTokens !== undefined ||
        data.saveCustomThemeName !== undefined
      ) {
        const themeName = data.saveCustomThemeName ?? "My Custom Theme";
        const existingTheme = await tx.query.customThemes.findFirst({
          where: and(
            eq(schema.customThemes.userId, user.id),
            eq(schema.customThemes.name, themeName)
          ),
        });

        await tx
          .update(schema.customThemes)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(schema.customThemes.userId, user.id));

        if (existingTheme) {
          await tx
            .update(schema.customThemes)
            .set({
              isActive: true,
              lightTokens: data.customLightTokens ?? existingTheme.lightTokens,
              darkTokens: data.customDarkTokens ?? existingTheme.darkTokens,
              updatedAt: new Date(),
            })
            .where(eq(schema.customThemes.id, existingTheme.id));
        } else {
          await tx.insert(schema.customThemes).values({
            userId: user.id,
            name: themeName,
            isActive: true,
            lightTokens: data.customLightTokens ?? {},
            darkTokens: data.customDarkTokens ?? {},
          });
        }
      }
    });

    await invalidateUserPreferencesCaches(user.id);
    return NextResponse.json({ persisted: "database" });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update theme preferences.");
  }
}
