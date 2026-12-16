"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import { TapPillGlide } from "@/components/interactions";
import { ThemeStudio } from "@/components/settings/theme-studio";
import { Loader2, Save } from "lucide-react";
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
}

export function SettingsClient(props: SettingsClientProps) {
  const router = useRouter();
  const { updateSettings } = useKamishTheme();
  const [section, setSection] = React.useState<"theme" | "account">("theme");
  const [saving, setSaving] = React.useState(false);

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
        <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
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
      )}
    </div>
  );
}

function emailString(val: string) {
  return val || "—";
}
