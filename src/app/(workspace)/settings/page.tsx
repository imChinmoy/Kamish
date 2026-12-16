import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getUserSettings } from "@/server/services/productivity";
import { getCloudinaryConfig } from "@/lib/cloudinary";
import { SettingsClient } from "@/components/settings/settings-client";
import { DbSetupBanner } from "@/components/ui/db-setup-banner";
import { PageHeader } from "@/components/layout/page-header";

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser("/settings");

  if (!hasConfiguredDatabaseUrl()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" />
        <DbSetupBanner />
      </div>
    );
  }

  const { profile, prefs } = await getUserSettings(user.id);
  const cloudinary = getCloudinaryConfig();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Customize your profile identity, banner, avatar, theme palette, and study preferences."
      />
      <SettingsClient
        email={profile?.email ?? user.email ?? ""}
        initialFullName={profile?.fullName ?? ""}
        initialAvatarUrl={profile?.avatarUrl ?? null}
        initialBannerUrl={profile?.bannerUrl ?? null}
        cloudinaryReady={cloudinary.isConfigured}
        initialTimezone={profile?.timezone ?? "UTC"}
        initialLanguage={profile?.preferredLanguage ?? "cpp"}
        initialTheme={profile?.themePreference ?? "system"}
        initialDailyReminder={prefs?.dailyReminderEnabled ?? true}
        initialMissedAlert={prefs?.missedDayAlertEnabled ?? true}
        initialWrapUpAlert={prefs?.sprintWrapUpAlertEnabled ?? true}
        initialReminderTime={prefs?.reminderTime ?? "09:00"}
        initialInactivityPause={prefs?.inactivityPauseEnabled ?? true}
        initialInactivityMinutes={prefs?.inactivityPauseMinutes ?? 10}
        initialStreakTargetMinutes={prefs?.streakTargetMinutes ?? 30}
        initialStudyTime={prefs?.defaultStudyTime ?? "evening"}
        initialAvailability={
          prefs?.defaultAvailability ?? {
            mon: 120,
            tue: 120,
            wed: 120,
            thu: 120,
            fri: 120,
            sat: 180,
            sun: 0,
          }
        }
      />
    </div>
  );
}
