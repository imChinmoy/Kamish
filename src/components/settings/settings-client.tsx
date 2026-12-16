"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import { TapPillGlide } from "@/components/interactions";
import { ThemeStudio } from "@/components/settings/theme-studio";
import { Camera, ImageIcon, Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type {
  CodingLanguageOption,
  StudyTimeOfDay,
  WeekdayKey,
  WeeklyAvailability,
} from "@/types/planly";

const WEEKDAYS: Array<{ key: WeekdayKey; label: string }> = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

interface SettingsClientProps {
  email: string;
  initialFullName: string;
  initialTimezone: string;
  initialLanguage: CodingLanguageOption;
  initialTheme: "light" | "dark" | "system";
  initialDailyReminder: boolean;
  initialMissedAlert: boolean;
  initialWrapUpAlert: boolean;
  initialReminderTime: string;
  initialInactivityPause: boolean;
  initialInactivityMinutes: number;
  initialStreakTargetMinutes: number;
  initialStudyTime: StudyTimeOfDay;
  initialAvailability: WeeklyAvailability;
  initialAvatarUrl: string | null;
  initialBannerUrl: string | null;
  cloudinaryReady: boolean;
}

export function SettingsClient(props: SettingsClientProps) {
  const router = useRouter();
  const { updateSettings } = useKamishTheme();
  const [section, setSection] = React.useState<"theme" | "account">("theme");
  const [saving, setSaving] = React.useState(false);
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(props.initialAvatarUrl);
  const [bannerUrl, setBannerUrl] = React.useState<string | null>(props.initialBannerUrl);
  const [uploadingKind, setUploadingKind] = React.useState<"avatar" | "banner" | null>(null);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);
  const bannerInputRef = React.useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = React.useState(props.initialFullName);
  const [timezone, setTimezone] = React.useState(props.initialTimezone);
  const [preferredLanguage, setPreferredLanguage] = React.useState<CodingLanguageOption>(
    props.initialLanguage
  );
  const [themePreference, setThemePreference] = React.useState<"light" | "dark" | "system">(
    props.initialTheme
  );
  const [dailyReminderEnabled, setDailyReminderEnabled] = React.useState(
    props.initialDailyReminder
  );
  const [missedDayAlertEnabled, setMissedDayAlertEnabled] = React.useState(
    props.initialMissedAlert
  );
  const [sprintWrapUpAlertEnabled, setSprintWrapUpAlertEnabled] = React.useState(
    props.initialWrapUpAlert
  );
  const [reminderTime, setReminderTime] = React.useState(props.initialReminderTime);
  const [inactivityPauseEnabled, setInactivityPauseEnabled] = React.useState(
    props.initialInactivityPause
  );
  const [inactivityPauseMinutes, setInactivityPauseMinutes] = React.useState(
    props.initialInactivityMinutes
  );
  const [streakTargetMinutes, setStreakTargetMinutes] = React.useState(
    props.initialStreakTargetMinutes
  );
  const [defaultStudyTime, setDefaultStudyTime] = React.useState<StudyTimeOfDay>(
    props.initialStudyTime
  );
  const [defaultAvailability, setDefaultAvailability] =
    React.useState<WeeklyAvailability>(props.initialAvailability);

const MAX_MEDIA_BYTES = 2 * 1024 * 1024;

  async function handleMediaUpload(kind: "avatar" | "banner", file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_MEDIA_BYTES) {
      toast.error("Image must be 2 MB or smaller.");
      if (kind === "avatar" && avatarInputRef.current) avatarInputRef.current.value = "";
      if (kind === "banner" && bannerInputRef.current) bannerInputRef.current.value = "";
      return;
    }
    setUploadingKind(kind);
    try {
      const formData = new FormData();
      formData.append("kind", kind);
      formData.append("file", file);
      const res = await fetch("/api/profile/media", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload media.");
      }
      if (kind === "avatar") {
        setAvatarUrl(data.url);
      } else {
        setBannerUrl(data.url);
      }
      toast.success(kind === "avatar" ? "Profile photo updated" : "Cover banner updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploadingKind(null);
      if (kind === "avatar" && avatarInputRef.current) avatarInputRef.current.value = "";
      if (kind === "banner" && bannerInputRef.current) bannerInputRef.current.value = "";
    }
  }

  async function handleMediaRemove(kind: "avatar" | "banner") {
    setUploadingKind(kind);
    try {
      const res = await fetch(`/api/profile/media?kind=${kind}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove image.");
      }
      if (kind === "avatar") {
        setAvatarUrl(null);
      } else {
        setBannerUrl(null);
      }
      toast.success(kind === "avatar" ? "Profile photo removed" : "Cover banner removed");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove image.");
    } finally {
      setUploadingKind(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          timezone,
          preferredLanguage,
          themePreference,
          dailyReminderEnabled,
          missedDayAlertEnabled,
          sprintWrapUpAlertEnabled,
          reminderTime,
          inactivityPauseEnabled,
          inactivityPauseMinutes: Number(inactivityPauseMinutes),
          streakTargetMinutes: Number(streakTargetMinutes),
          defaultStudyTime,
          defaultAvailability,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings.");
      updateSettings({ themeMode: themePreference }, { persistServer: false });
      toast.success("Settings saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <TapPillGlide
        options={[
          { value: "theme", label: "Theme Studio & Layout" },
          { value: "account", label: "Account, Study & Notifications" },
        ]}
        value={section}
        onChange={setSection}
        ariaLabel="Settings section"
      />

      {section === "theme" ? (
        <ThemeStudio />
      ) : (
        <div className="space-y-6 max-w-3xl">
        <Card className="overflow-hidden">
          <div className="relative h-36 w-full bg-gradient-to-r from-surface-elevated via-surface to-surface-elevated border-b border-border/70">
            {bannerUrl ? (
              <Image
                src={bannerUrl}
                alt="Profile cover banner"
                fill
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
                <ImageIcon className="h-4 w-4 opacity-70" />
                <span>Add a wide cover banner (recommended 1600x400)</span>
              </div>
            )}
            <div className="absolute right-3 top-3 flex items-center gap-2">
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleMediaUpload("banner", e.target.files?.[0])}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={uploadingKind !== null}
                onClick={() => bannerInputRef.current?.click()}
              >
                {uploadingKind === "banner" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                {bannerUrl ? "Change banner" : "Upload banner"}
              </Button>
              {bannerUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingKind !== null}
                  onClick={() => void handleMediaRemove("banner")}
                  aria-label="Remove cover banner"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>

          <CardContent className="pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative -mt-12 h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-md)] border-2 border-card bg-surface-elevated kamish-clay flex items-center justify-center">
                  {avatarUrl ? (
                    <Image
                      src={avatarUrl}
                      alt={fullName || "Profile avatar"}
                      width={80}
                      height={80}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-semibold text-primary">
                      {(fullName || props.email || "K")
                        .split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Profile Photo &amp; Cover Banner</h3>
                  <p className="text-xs text-muted-foreground">
                    JPG, PNG, WebP, or GIF via Cloudinary (max 2 MB per image).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleMediaUpload("avatar", e.target.files?.[0])}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingKind !== null}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {uploadingKind === "avatar" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  {avatarUrl ? "Change photo" : "Upload photo"}
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={uploadingKind !== null}
                    onClick={() => void handleMediaRemove("avatar")}
                    aria-label="Remove profile photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {!props.cloudinaryReady && (
              <p className="mt-4 rounded-[var(--radius-sm)] border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground">
                Cloudinary uploads need <code className="font-mono">CLOUDINARY_CLOUD_NAME</code> and{" "}
                <code className="font-mono">CLOUDINARY_API_KEY</code> added to{" "}
                <code className="font-mono">.env.local</code> (your API secret is already saved).
              </p>
            )}
          </CardContent>
        </Card>

        <form onSubmit={handleSave} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile &amp; Account</CardTitle>
          <CardDescription>
            Manage your learner identity, timezone, and coding preferences.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="set-name">Full name</Label>
            <Input
              id="set-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-email">Account email</Label>
            <Input id="set-email" value={emailString(props.email)} disabled />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-tz">Timezone</Label>
            <Input
              id="set-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Preferred language</Label>
            <Select
              value={preferredLanguage}
              onValueChange={(v) => setPreferredLanguage(v as CodingLanguageOption)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cpp">C++</SelectItem>
                <SelectItem value="java">Java</SelectItem>
                <SelectItem value="python">Python</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance &amp; Study Preferences</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Theme preference</Label>
            <Select
              value={themePreference}
              onValueChange={(v) =>
                setThemePreference(v as "light" | "dark" | "system")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="system">System</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Preferred study time</Label>
            <Select
              value={defaultStudyTime}
              onValueChange={(v) => setDefaultStudyTime(v as StudyTimeOfDay)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="morning">Morning</SelectItem>
                <SelectItem value="afternoon">Afternoon</SelectItem>
                <SelectItem value="evening">Evening</SelectItem>
                <SelectItem value="night">Late night</SelectItem>
                <SelectItem value="flexible">Flexible</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="streak-target">Daily streak goal (minutes)</Label>
            <Input
              id="streak-target"
              type="number"
              min={5}
              max={300}
              value={streakTargetMinutes}
              onChange={(e) => setStreakTargetMinutes(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inactivity-mins">Auto-pause timer after inactivity (mins)</Label>
            <Input
              id="inactivity-mins"
              type="number"
              min={1}
              max={60}
              value={inactivityPauseMinutes}
              onChange={(e) => setInactivityPauseMinutes(Number(e.target.value))}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Default Weekly Availability</CardTitle>
          <CardDescription>
            Baseline study hours pre-filled when you start a new roadmap.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {WEEKDAYS.map((d) => {
            const hrs = Math.round((defaultAvailability[d.key] ?? 0) / 60);
            return (
              <div key={d.key} className="flex items-center justify-between py-2.5 text-sm">
                <span>{d.label}</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() =>
                      setDefaultAvailability((p) => ({
                        ...p,
                        [d.key]: Math.max(0, (p[d.key] ?? 0) - 60),
                      }))
                    }
                  >
                    -
                  </Button>
                  <span className="w-12 text-center text-xs font-medium tabular-nums">
                    {hrs}h
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() =>
                      setDefaultAvailability((p) => ({
                        ...p,
                        [d.key]: Math.min(720, (p[d.key] ?? 0) + 60),
                      }))
                    }
                  >
                    +
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notifications &amp; Timer Safety</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Daily study reminders</p>
              <p className="text-xs text-muted-foreground">
                Show daily schedule summary at your preferred reminder time
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="h-8 w-28 text-xs"
              />
              <Switch
                checked={dailyReminderEnabled}
                onCheckedChange={setDailyReminderEnabled}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Missed-day recovery alerts</p>
              <p className="text-xs text-muted-foreground">
                Prompt catch-up options when scheduled tasks are overdue
              </p>
            </div>
            <Switch
              checked={missedDayAlertEnabled}
              onCheckedChange={setMissedDayAlertEnabled}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Sprint wrap-up reminders</p>
              <p className="text-xs text-muted-foreground">
                Notify at the end of each 7-day sprint to review performance
              </p>
            </div>
            <Switch
              checked={sprintWrapUpAlertEnabled}
              onCheckedChange={setSprintWrapUpAlertEnabled}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Inactivity auto-pause</p>
              <p className="text-xs text-muted-foreground">
                Automatically pause active study timer if tab is closed or idle
              </p>
            </div>
            <Switch
              checked={inactivityPauseEnabled}
              onCheckedChange={setInactivityPauseEnabled}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline">
          <Link href="/planly">Manage study plans &amp; goals</Link>
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </Button>
      </div>
    </form>
        </div>
      )}
    </div>
  );
}

function emailString(val: string) {
  return val || "—";
}
