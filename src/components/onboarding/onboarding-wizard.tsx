"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn, formatMinutes, formatShortDate, getTodayIsoLocal } from "@/lib/utils";
import {
  computeAdjustedMinutes,
  getSubjectRecommendations,
} from "@/engine/prioritization";
import {
  addDaysIso,
  checkDeadlineFeasibility,
  computeEstimatedDays,
  getWeeklyTotalMinutes,
} from "@/engine/workload";
import type { GeneratedSchedule } from "@/engine/scheduler";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { toast } from "sonner";
import type {
  CodingLanguageOption,
  CompanyRegionOption,
  ExperienceOption,
  InterviewTargetOption,
  KnowledgeLevel,
  RoleOption,
  StudyTimeOfDay,
  SyllabusSnapshot,
  WeekdayKey,
  WeeklyAvailability,
} from "@/types/planly";

const GUEST_STORAGE_KEY = "planly-guest-goal";

const STEP_TITLES = [
  "About you",
  "Build your preparation",
  "Review your roadmap",
  "Setup weekly availability",
  "Finalise your plan",
];

const ROLE_OPTIONS: Array<{ value: RoleOption; label: string }> = [
  { value: "SDE Intern", label: "SDE Intern" },
  { value: "Software Engineer", label: "Software Engineer" },
  { value: "Backend Engineer", label: "Backend Engineer" },
  { value: "Frontend Engineer", label: "Frontend Engineer" },
];

const EXP_OPTIONS: Array<{ value: ExperienceOption; label: string }> = [
  { value: "fresher", label: "Fresher / Student" },
  { value: "0-2", label: "0 - 2 years" },
  { value: "2-5", label: "2 - 5 years" },
  { value: "5+", label: "5+ years" },
];

const TARGET_OPTIONS: Array<{ value: InterviewTargetOption; label: string }> = [
  { value: "Startups", label: "Startups" },
  { value: "FAANG", label: "FAANG" },
  { value: "Product-based companies", label: "All Product Based Companies" },
  { value: "Open to all", label: "Open to all" },
];

const REGION_OPTIONS: Array<{ value: CompanyRegionOption; label: string }> = [
  { value: "india", label: "India" },
  { value: "us_europe", label: "US/Europe/Others" },
];

const LANGUAGE_OPTIONS: Array<{ value: CodingLanguageOption; label: string }> = [
  { value: "cpp", label: "C++" },
  { value: "java", label: "Java" },
  { value: "python", label: "Python" },
];

const STUDY_TIME_OPTIONS: Array<{ value: StudyTimeOfDay; label: string }> = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
  { value: "night", label: "Late night" },
  { value: "flexible", label: "Flexible" },
];

const LEVEL_OPTIONS: Array<{
  value: KnowledgeLevel;
  label: string;
  description: string;
}> = [
  {
    value: "new_to_this",
    label: "New to this",
    description: "Start from zero with thorough theory & guided practice (1.35x time)",
  },
  {
    value: "basic",
    label: "Basic",
    description: "Know syntax/basics, need structured pattern coverage (1.15x time)",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    description: "Can solve common problems, focus on consistency (0.95x time)",
  },
  {
    value: "strong",
    label: "Strong",
    description: "Fast-track revision and advanced problem solving (0.65x time)",
  },
];

const WEEKDAYS: Array<{ key: WeekdayKey; label: string; short: string }> = [
  { key: "mon", label: "Monday", short: "Mon" },
  { key: "tue", label: "Tuesday", short: "Tue" },
  { key: "wed", label: "Wednesday", short: "Wed" },
  { key: "thu", label: "Thursday", short: "Thu" },
  { key: "fri", label: "Friday", short: "Fri" },
  { key: "sat", label: "Saturday", short: "Sat" },
  { key: "sun", label: "Sunday", short: "Sun" },
];

export interface CatalogSubject {
  id: number;
  slug: string;
  name: string;
  description: string;
  defaultImportance: string;
  topics: Array<{
    id: number;
    slug: string;
    title: string;
    categoryName: string;
    taskType: string;
    difficulty: string;
    baseEstMinutes: number;
    priorityRank: number;
  }>;
}

interface SyllabusVersionRow {
  id: number;
  versionNo: number;
  changeSummary: string;
  createdAt: string;
}

interface OnboardingWizardProps {
  isAuthenticated: boolean;
  hasDatabase: boolean;
  initialFullName: string;
  catalog: CatalogSubject[];
}

export function OnboardingWizard({
  isAuthenticated,
  hasDatabase,
  initialFullName,
  catalog,
}: OnboardingWizardProps) {
  const router = useRouter();
  const todayIso = React.useMemo(
    () => getTodayIsoLocal(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
    []
  );
  const tomorrowIso = React.useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const [step, setStep] = React.useState(1);
  const [loadingDraft, setLoadingDraft] = React.useState(isAuthenticated && hasDatabase);
  const [saving, setSaving] = React.useState(false);
  const [saveLabel, setSaveLabel] = React.useState<string>("");
  const [showAuthDialog, setShowAuthDialog] = React.useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = React.useState(false);
  const [showHistoryDialog, setShowHistoryDialog] = React.useState(false);
  const [generatingStage, setGeneratingStage] = React.useState<number | null>(null);

  const [goalId, setGoalId] = React.useState<number | null>(null);
  const [fullName, setFullName] = React.useState(initialFullName);
  const [role, setRole] = React.useState<RoleOption | null>(null);
  const [experience, setExperience] = React.useState<ExperienceOption | null>(null);
  const [interviewTarget, setInterviewTarget] = React.useState<InterviewTargetOption | null>(null);
  const [companyRegion, setCompanyRegion] = React.useState<CompanyRegionOption | null>(null);
  const [preferredLanguage, setPreferredLanguage] = React.useState<CodingLanguageOption>("cpp");
  const [preferredStudyTime, setPreferredStudyTime] = React.useState<StudyTimeOfDay>("evening");

  // Step 2: Subjects & Levels
  const [selectedSubjectIds, setSelectedSubjectIds] = React.useState<number[]>([]);
  const [subjectLevels, setSubjectLevels] = React.useState<Record<number, KnowledgeLevel>>({});
  const [detectedLevels, setDetectedLevels] = React.useState<
    Record<number, { level: KnowledgeLevel; solvedCount: number; detected: boolean }>
  >({});

  // Step 3: Roadmap & Versions
  const [snapshot, setSnapshot] = React.useState<SyllabusSnapshot | null>(null);
  const [excludedTopicIds, setExcludedTopicIds] = React.useState<number[]>([]);
  const [versions, setVersions] = React.useState<SyllabusVersionRow[]>([]);

  // Step 4: Availability & Deadline
  const [availability, setAvailability] = React.useState<WeeklyAvailability>({
    mon: 120,
    tue: 120,
    wed: 120,
    thu: 120,
    fri: 120,
    sat: 180,
    sun: 0,
  });
  const [targetCompletionDate, setTargetCompletionDate] = React.useState<string>("");

  // Step 5: Finalise & Preview
  const [planName, setPlanName] = React.useState("");
  const [startOption, setStartOption] = React.useState<"today" | "tomorrow" | "custom">("today");
  const [customStartDate, setCustomStartDate] = React.useState(tomorrowIso);
  const [previewSchedule, setPreviewSchedule] = React.useState<GeneratedSchedule | null>(null);
  const [nameAvailable, setNameAvailable] = React.useState(true);
  const [loadingPreview, setLoadingPreview] = React.useState(false);

  // Restore guest local goal if present
  React.useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(GUEST_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.fullName) setFullName(parsed.fullName);
      if (parsed.role) setRole(parsed.role);
      if (parsed.experience) setExperience(parsed.experience);
      if (parsed.interviewTarget) setInterviewTarget(parsed.interviewTarget);
      if (parsed.companyRegion) setCompanyRegion(parsed.companyRegion);
      if (parsed.preferredLanguage) setPreferredLanguage(parsed.preferredLanguage);
      if (parsed.preferredStudyTime) setPreferredStudyTime(parsed.preferredStudyTime);
    } catch {
      // ignore invalid storage
    }
  }, []);

  // Load existing server draft when authenticated
  React.useEffect(() => {
    if (!isAuthenticated || !hasDatabase) {
      setLoadingDraft(false);
      return;
    }

    let mounted = true;
    fetch("/api/onboarding/draft")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        if (data.detectedLevels) setDetectedLevels(data.detectedLevels);

        if (data.draft) {
          const d = data.draft;
          setGoalId(d.id);
          if (d.role) setRole(d.role);
          if (d.experience) setExperience(d.experience);
          if (d.interviewTarget) setInterviewTarget(d.interviewTarget);
          if (d.companyRegion) setCompanyRegion(d.companyRegion);
          if (d.preferredLanguage) setPreferredLanguage(d.preferredLanguage);
          if (d.preferredStudyTime) setPreferredStudyTime(d.preferredStudyTime);
          if (d.availability) setAvailability(d.availability);
          if (d.targetCompletionDate) setTargetCompletionDate(d.targetCompletionDate);
          if (d.planName) setPlanName(d.planName);

          const userSubs = data.userSubjects ?? [];
          const activeSubIds = userSubs
            .filter((us: { selected: boolean }) => us.selected)
            .map((us: { subjectId: number }) => us.subjectId);
          if (activeSubIds.length > 0) setSelectedSubjectIds(activeSubIds);

          const lvls: Record<number, KnowledgeLevel> = {};
          for (const us of userSubs) {
            if (us.knowledgeLevel) lvls[us.subjectId] = us.knowledgeLevel;
          }
          setSubjectLevels(lvls);

          const exIds = (data.userTopics ?? [])
            .filter((ut: { included: boolean }) => !ut.included)
            .map((ut: { topicId: number }) => ut.topicId);
          setExcludedTopicIds(exIds);
          if (data.versions) setVersions(data.versions);
          if (data.snapshot) setSnapshot(data.snapshot);

          // Resume exact wizard step
          const stepMap: Record<string, number> = {
            draft_started: 1,
            draft_goal_added: 2,
            draft_subjects_selected: 2,
            draft_levels_confirmed: 3,
            draft_syllabus_reviewed: 4,
            draft_availability_selected: 5,
            draft_preview_ready: 5,
          };
          const resumeStep = stepMap[d.wizardStep] ?? 1;
          setStep(resumeStep);
          if (resumeStep > 1) {
            toast.info("Resumed your saved onboarding draft.");
          }
        }
      })
      .finally(() => {
        if (mounted) setLoadingDraft(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, hasDatabase]);

  // Persist Step 1 locally for guests
  React.useEffect(() => {
    if (role || experience || interviewTarget || companyRegion) {
      try {
        window.sessionStorage.setItem(
          GUEST_STORAGE_KEY,
          JSON.stringify({
            fullName,
            role,
            experience,
            interviewTarget,
            companyRegion,
            preferredLanguage,
            preferredStudyTime,
          })
        );
        if (!isAuthenticated) {
          setSaveLabel("Draft saved locally");
        }
      } catch {
        // ignore
      }
    }
  }, [
    fullName,
    role,
    experience,
    interviewTarget,
    companyRegion,
    preferredLanguage,
    preferredStudyTime,
    isAuthenticated,
  ]);

  const recommendations = React.useMemo(() => {
    return getSubjectRecommendations({
      role: role ?? "Software Engineer",
      experience: experience ?? "0-2",
      interviewTarget: interviewTarget ?? "Product-based companies",
    });
  }, [role, experience, interviewTarget]);

  // Pre-fill recommended subjects when entering Step 2 with empty selection
  React.useEffect(() => {
    if (step === 2 && selectedSubjectIds.length === 0 && catalog.length > 0) {
      const recSlugs = new Set(
        recommendations.filter((r) => r.recommended).map((r) => r.subjectSlug)
      );
      const ids = catalog.filter((s) => recSlugs.has(s.slug)).map((s) => s.id);
      setSelectedSubjectIds(ids);

      const initialLevels: Record<number, KnowledgeLevel> = { ...subjectLevels };
      for (const id of ids) {
        if (!initialLevels[id]) {
          initialLevels[id] = detectedLevels[id]?.level ?? "basic";
        }
      }
      setSubjectLevels(initialLevels);
    }
  }, [step, selectedSubjectIds.length, catalog, recommendations, detectedLevels, subjectLevels]);

  const resolvedStartDate =
    startOption === "today"
      ? todayIso
      : startOption === "tomorrow"
        ? tomorrowIso
        : customStartDate;

  const totalRoadmapMinutes = React.useMemo(() => {
    if (!snapshot) {
      let sum = 0;
      for (const id of selectedSubjectIds) {
        const sub = catalog.find((s) => s.id === id);
        if (!sub) continue;
        const lvl = subjectLevels[id] ?? "basic";
        for (const t of sub.topics) {
          if (!excludedTopicIds.includes(t.id)) {
            sum += computeAdjustedMinutes(
              t.baseEstMinutes,
              lvl,
              (t.taskType as "theory" | "practice") || "practice"
            );
          }
        }
      }
      return sum;
    }
    return snapshot.subjects.reduce(
      (sum, sub) =>
        sum +
        sub.topics
          .filter((t) => !excludedTopicIds.includes(t.topicId))
          .reduce((ts, t) => ts + t.adjustedEstMinutes, 0),
      0
    );
  }, [snapshot, selectedSubjectIds, catalog, subjectLevels, excludedTopicIds]);

  const weeklyMinutes = getWeeklyTotalMinutes(availability);
  const estScheduleStats = React.useMemo(
    () => computeEstimatedDays(totalRoadmapMinutes, availability, resolvedStartDate),
    [totalRoadmapMinutes, availability, resolvedStartDate]
  );
  const deadlineCheck = React.useMemo(
    () =>
      checkDeadlineFeasibility(
        totalRoadmapMinutes,
        availability,
        resolvedStartDate,
        targetCompletionDate || null
      ),
    [totalRoadmapMinutes, availability, resolvedStartDate, targetCompletionDate]
  );

  // Remaining hours check for "Today" start option
  const canStartToday = React.useMemo(() => {
    const now = new Date();
    const minutesLeftToday = (23 - now.getHours()) * 60 + (60 - now.getMinutes());
    const jsDay = now.getDay();
    const weekdayOrder: WeekdayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const todayRequired = availability[weekdayOrder[jsDay]] ?? 0;
    return todayRequired <= minutesLeftToday;
  }, [availability]);

  React.useEffect(() => {
    if (!canStartToday && startOption === "today") {
      setStartOption("tomorrow");
    }
  }, [canStartToday, startOption]);

  async function saveDraftToServer(payload: Record<string, unknown>) {
    setSaving(true);
    setSaveLabel("Saving...");
    try {
      const res = await fetch("/api/onboarding/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: goalId ?? undefined, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save draft.");
      }
      setGoalId(data.draft.id);
      if (data.snapshot) setSnapshot(data.snapshot);
      if (data.versions) setVersions(data.versions);
      setSaveLabel("Draft saved");
      return data;
    } finally {
      setSaving(false);
    }
  }

  async function handleStep1Continue() {
    if (!role || !experience || !interviewTarget || !companyRegion) {
      toast.error("Please answer all required questions to continue.");
      return;
    }
    if (!isAuthenticated) {
      setShowAuthDialog(true);
      return;
    }
    if (!hasDatabase) {
      toast.error("Configure your database password in .env.local to save server drafts.");
      return;
    }
    try {
      await saveDraftToServer({
        wizardStep: "draft_goal_added",
        fullName: fullName.trim() || undefined,
        role,
        experience,
        interviewTarget,
        companyRegion,
        preferredLanguage,
        preferredStudyTime,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      setStep(2);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save step 1.");
    }
  }

  async function handleStep2Continue() {
    if (selectedSubjectIds.length === 0) {
      toast.error("Select at least one subject to continue.");
      return;
    }
    const missingLevel = selectedSubjectIds.some((id) => !subjectLevels[id]);
    if (missingLevel) {
      toast.error("Select a comfort level for every selected subject.");
      return;
    }

    try {
      const subjectsPayload = catalog.map((s) => ({
        subjectId: s.id,
        selected: selectedSubjectIds.includes(s.id),
        knowledgeLevel: selectedSubjectIds.includes(s.id)
          ? subjectLevels[s.id] ?? "basic"
          : null,
        priorityWeight:
          recommendations.find((r) => r.subjectSlug === s.slug)?.priorityWeight ?? 50,
      }));

      await saveDraftToServer({
        wizardStep: "draft_levels_confirmed",
        preferredLanguage,
        subjects: subjectsPayload,
      });
      setStep(3);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save subjects.");
    }
  }

  async function handleStep3Continue() {
    const totalActiveTopics =
      snapshot?.subjects.reduce(
        (sum, s) =>
          sum + s.topics.filter((t) => !excludedTopicIds.includes(t.topicId)).length,
        0
      ) ?? 0;

    if (totalActiveTopics === 0) {
      toast.error("Keep at least one topic in your roadmap.");
      return;
    }

    try {
      await saveDraftToServer({
        wizardStep: "draft_syllabus_reviewed",
        excludedTopicIds,
      });
      setStep(4);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save roadmap.");
    }
  }

  async function loadSprintPreview(overrideName?: string, overrideDate?: string) {
    if (!goalId) return;
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/onboarding/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId,
          planName: (overrideName ?? planName).trim() || undefined,
          startDate: overrideDate ?? resolvedStartDate,
          targetCompletionDate: targetCompletionDate || null,
          availability,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPreviewSchedule(data.schedule);
        setNameAvailable(data.nameAvailable);
      }
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleStep4Continue() {
    if (weeklyMinutes < 60) {
      toast.error("Allocate at least 1 study hour across your week.");
      return;
    }

    const defaultPlanName =
      planName.trim() ||
      `${role ?? "Prep"} · ${interviewTarget === "Product-based companies" ? "Product" : interviewTarget ?? "Roadmap"}`;
    setPlanName(defaultPlanName);

    try {
      await saveDraftToServer({
        wizardStep: "draft_availability_selected",
        availability,
        targetCompletionDate: targetCompletionDate || null,
        planName: defaultPlanName,
      });
      setStep(5);
      await loadSprintPreview(defaultPlanName, resolvedStartDate);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save availability.");
    }
  }

  async function handleGeneratePlan() {
    if (!goalId) return;
    if (!planName.trim() || planName.trim().length > 60) {
      toast.error("Enter a plan name (1–60 characters).");
      return;
    }

    setGeneratingStage(0);
    const interval = window.setInterval(() => {
      setGeneratingStage((prev) => (prev !== null && prev < 4 ? prev + 1 : prev));
    }, 450);

    try {
      const res = await fetch("/api/onboarding/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId,
          planName: planName.trim(),
          startDate: resolvedStartDate,
          targetCompletionDate: targetCompletionDate || null,
          availability,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate plan.");
      }

      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
      setGeneratingStage(4);
      toast.success("Your personalized study plan is ready!");
      router.push(`/planly/${data.plan.slug}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Plan generation failed.");
      setGeneratingStage(null);
    } finally {
      window.clearInterval(interval);
    }
  }

  async function handleDiscardDraft() {
    try {
      if (goalId) {
        await fetch(`/api/onboarding/draft?goalId=${goalId}`, { method: "DELETE" });
      }
      window.sessionStorage.removeItem(GUEST_STORAGE_KEY);
      toast.success("Draft discarded");
      router.push("/planly");
      router.refresh();
    } catch {
      toast.error("Could not discard draft.");
    }
  }

  async function handleRestoreVersion(versionId: number) {
    if (!goalId) return;
    try {
      const res = await fetch("/api/onboarding/syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", goalId, versionId }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setSnapshot(data.snapshot);
      const exIds: number[] = [];
      for (const s of data.snapshot.subjects) {
        for (const t of s.topics) {
          if (!t.included) exIds.push(t.topicId);
        }
      }
      setExcludedTopicIds(exIds);
      setShowHistoryDialog(false);
      toast.success("Version restored successfully");
    } catch {
      toast.error("Could not restore syllabus version.");
    }
  }

  if (loadingDraft) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Checking for an in-progress draft…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {STEP_TITLES[step - 1]}
          </h1>
          <p className="text-xs text-muted-foreground">
            Step {step} of {STEP_TITLES.length}
            {saveLabel ? ` · ${saveLabel}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowDiscardDialog(true)}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Discard my plan
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/planly">Close</Link>
          </Button>
        </div>
      </div>

      <Progress value={(step / STEP_TITLES.length) * 100} />

      {/* STEP 1: ABOUT YOU */}
      {step === 1 ? (
        <div className="space-y-6 rounded-xl border border-border bg-card p-6">
          {isAuthenticated ? (
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="wizard-name">Your name</Label>
              <Input
                id="wizard-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your name"
              />
            </div>
          ) : null}

          <div className="space-y-2.5">
            <Label className="text-sm font-medium">
              1. Which role are you preparing for? <span className="text-destructive">*</span>
            </Label>
            <div className="flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={cn(
                    "rounded-lg border px-3.5 py-2 text-sm transition-colors cursor-pointer",
                    role === opt.value
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <Label className="text-sm font-medium">
              2. How much experience do you have? <span className="text-destructive">*</span>
            </Label>
            <div className="flex flex-wrap gap-2">
              {EXP_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setExperience(opt.value)}
                  className={cn(
                    "rounded-lg border px-3.5 py-2 text-sm transition-colors cursor-pointer",
                    experience === opt.value
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <Label className="text-sm font-medium">
              3. What kind of interviews are you mainly targeting?{" "}
              <span className="text-destructive">*</span>
            </Label>
            <div className="flex flex-wrap gap-2">
              {TARGET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setInterviewTarget(opt.value)}
                  className={cn(
                    "rounded-lg border px-3.5 py-2 text-sm transition-colors cursor-pointer",
                    interviewTarget === opt.value
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <Label className="text-sm font-medium">
              4. Which region are you preparing for? <span className="text-destructive">*</span>
            </Label>
            <div className="flex flex-wrap gap-2">
              {REGION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCompanyRegion(opt.value)}
                  className={cn(
                    "rounded-lg border px-3.5 py-2 text-sm transition-colors cursor-pointer",
                    companyRegion === opt.value
                      ? "border-primary bg-primary/10 font-medium text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Preferred coding language</Label>
              <div className="flex flex-wrap gap-2">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPreferredLanguage(opt.value)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      preferredLanguage === opt.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Preferred study time</Label>
              <div className="flex flex-wrap gap-2">
                {STUDY_TIME_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPreferredStudyTime(opt.value)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      preferredStudyTime === opt.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button
              type="button"
              disabled={!role || !experience || !interviewTarget || !companyRegion || saving}
              onClick={handleStep1Continue}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* STEP 2: SUBJECTS & COMFORT LEVELS */}
      {step === 2 ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold">1. Select your subjects</h2>
              <p className="text-xs text-muted-foreground">
                We pre-selected essentials for {role ?? "your role"} ({interviewTarget ?? "interviews"}). Customize freely.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {catalog.map((sub) => {
                const selected = selectedSubjectIds.includes(sub.id);
                const rec = recommendations.find((r) => r.subjectSlug === sub.slug);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubjectIds((prev) =>
                        prev.includes(sub.id)
                          ? prev.filter((id) => id !== sub.id)
                          : [...prev, sub.id]
                      );
                      if (!selected && !subjectLevels[sub.id]) {
                        setSubjectLevels((prev) => ({
                          ...prev,
                          [sub.id]: detectedLevels[sub.id]?.level ?? "basic",
                        }));
                      }
                    }}
                    className={cn(
                      "flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors cursor-pointer",
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:bg-muted/40"
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{sub.name}</span>
                        {rec?.recommended ? (
                          <Badge variant="default" className="text-[10px]">
                            Recommended
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {rec?.reason ?? sub.description}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {sub.topics.length} topics
                      </p>
                    </div>
                    <div
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border"
                      )}
                    >
                      {selected ? <Check className="h-3.5 w-3.5" /> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold">2. Set your comfort level per subject</h2>
              <p className="text-xs text-muted-foreground">
                Determines topic time multipliers and whether foundational theory or fast revision is scheduled.
              </p>
            </div>

            <div className="space-y-4">
              {selectedSubjectIds.map((id) => {
                const sub = catalog.find((s) => s.id === id);
                if (!sub) return null;
                const det = detectedLevels[id];
                const currentLevel = subjectLevels[id] ?? "basic";

                return (
                  <div key={id} className="space-y-2.5 rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{sub.name}</span>
                      {det?.detected ? (
                        <Badge variant="success" className="gap-1 text-[11px]">
                          <Sparkles className="h-3 w-3" />
                          Estimated from {det.solvedCount} solved problems
                        </Badge>
                      ) : null}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {LEVEL_OPTIONS.map((lvl) => (
                        <button
                          key={lvl.value}
                          type="button"
                          onClick={() =>
                            setSubjectLevels((prev) => ({ ...prev, [id]: lvl.value }))
                          }
                          className={cn(
                            "rounded-md border p-2.5 text-left transition-colors cursor-pointer",
                            currentLevel === lvl.value
                              ? "border-primary bg-primary/10"
                              : "border-border hover:bg-muted/40"
                          )}
                        >
                          <p
                            className={cn(
                              "text-xs font-semibold",
                              currentLevel === lvl.value ? "text-primary" : "text-foreground"
                            )}
                          >
                            {lvl.label}
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground leading-snug">
                            {lvl.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button
              type="button"
              disabled={selectedSubjectIds.length === 0 || saving}
              onClick={handleStep2Continue}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Confirm levels & build roadmap
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* STEP 3: REVIEW ROADMAP */}
      {step === 3 ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Review your personalized syllabus</h2>
                <p className="text-xs text-muted-foreground">
                  Topics are ordered by prerequisites and weighted across subjects. Total estimated study:{" "}
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatMinutes(totalRoadmapMinutes)}
                  </span>
                </p>
              </div>
              {versions.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowHistoryDialog(true)}
                >
                  <History className="h-3.5 w-3.5" />
                  Version history ({versions.length})
                </Button>
              ) : null}
            </div>

            <Accordion
              type="multiple"
              defaultValue={snapshot?.subjects.map((s) => s.subjectSlug) ?? []}
              className="space-y-3"
            >
              {snapshot?.subjects.map((sub) => {
                const activeCount = sub.topics.filter(
                  (t) => !excludedTopicIds.includes(t.topicId)
                ).length;
                const subMins = sub.topics
                  .filter((t) => !excludedTopicIds.includes(t.topicId))
                  .reduce((s, t) => s + t.adjustedEstMinutes, 0);

                return (
                  <AccordionItem key={sub.subjectId} value={sub.subjectSlug}>
                    <AccordionTrigger>
                      <div className="flex flex-1 items-center justify-between pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{sub.subjectName}</span>
                          <Badge variant="secondary" className="text-[11px]">
                            {sub.knowledgeLevel.replaceAll("_", " ")}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {activeCount}/{sub.topics.length} topics · {formatMinutes(subMins)}
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      {sub.topics.map((topic) => {
                        const included = !excludedTopicIds.includes(topic.topicId);
                        return (
                          <div
                            key={topic.topicId}
                            className={cn(
                              "flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs",
                              included
                                ? "border-border bg-background"
                                : "border-border/50 bg-muted/30 opacity-60"
                            )}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="font-medium text-foreground">{topic.title}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {topic.categoryName} · {topic.taskType} · {topic.difficulty}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="tabular-nums text-muted-foreground">
                                {formatMinutes(topic.adjustedEstMinutes)}
                              </span>
                              <Switch
                                checked={included}
                                onCheckedChange={(checked) => {
                                  setExcludedTopicIds((prev) =>
                                    checked
                                      ? prev.filter((id) => id !== topic.topicId)
                                      : [...prev, topic.topicId]
                                  );
                                }}
                                aria-label={`Include ${topic.title}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </div>

          <div className="flex items-center justify-between">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" disabled={saving} onClick={handleStep3Continue}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Confirm content
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* STEP 4: WEEKLY AVAILABILITY */}
      {step === 4 ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Set your weekly study availability</h2>
                <p className="text-xs text-muted-foreground">
                  Set 0 hours on rest days. Planly packs sprints realistically around your schedule.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const monVal = availability.mon;
                  setAvailability((prev) => ({
                    ...prev,
                    tue: monVal,
                    wed: monVal,
                    thu: monVal,
                    fri: monVal,
                  }));
                  toast.success("Copied Monday hours to Tue–Fri");
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Mon to weekdays
              </Button>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border">
              {WEEKDAYS.map((day) => {
                const hrs = Math.round((availability[day.key] ?? 0) / 60);
                return (
                  <div
                    key={day.key}
                    className="flex items-center justify-between px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{day.label}</span>
                      {hrs === 0 ? <Badge variant="outline">Day off</Badge> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          setAvailability((prev) => ({
                            ...prev,
                            [day.key]: Math.max(0, (prev[day.key] ?? 0) - 60),
                          }))
                        }
                      >
                        -
                      </Button>
                      <span className="w-16 text-center font-medium tabular-nums">
                        {hrs} {hrs === 1 ? "hr" : "hrs"}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          setAvailability((prev) => ({
                            ...prev,
                            [day.key]: Math.min(720, (prev[day.key] ?? 0) + 60),
                          }))
                        }
                      >
                        +
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Weekly capacity</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {formatMinutes(weeklyMinutes)} / week
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimated duration</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {estScheduleStats.estimatedDays} days ({estScheduleStats.sprintCount} sprints)
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="target-date" className="text-xs text-muted-foreground">
                  Target completion date (optional)
                </Label>
                <Input
                  id="target-date"
                  type="date"
                  min={tomorrowIso}
                  value={targetCompletionDate}
                  onChange={(e) => setTargetCompletionDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {!deadlineCheck.feasible && deadlineCheck.message ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{deadlineCheck.message}</span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between">
            <Button type="button" variant="outline" onClick={() => setStep(3)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button
              type="button"
              disabled={weeklyMinutes < 60 || saving}
              onClick={handleStep4Continue}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Confirm availability
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* STEP 5: FINALISE & SPRINT PREVIEW */}
      {step === 5 ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="plan-name">Name your plan</Label>
                <Input
                  id="plan-name"
                  value={planName}
                  maxLength={60}
                  onChange={(e) => setPlanName(e.target.value)}
                  onBlur={() => loadSprintPreview(planName, resolvedStartDate)}
                  placeholder="e.g. Software Engineer · FAANG Prep"
                />
                {!nameAvailable ? (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    You already have a plan with this name — a unique slug suffix will be assigned or pick another name.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label>When do you want to start?</Label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!canStartToday}
                    onClick={() => {
                      setStartOption("today");
                      loadSprintPreview(planName, todayIso);
                    }}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                      startOption === "today"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStartOption("tomorrow");
                      loadSprintPreview(planName, tomorrowIso);
                    }}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer",
                      startOption === "tomorrow"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartOption("custom")}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer",
                      startOption === "custom"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    Custom date
                  </button>
                </div>
                {startOption === "custom" ? (
                  <Input
                    type="date"
                    min={todayIso}
                    value={customStartDate}
                    onChange={(e) => {
                      setCustomStartDate(e.target.value);
                      loadSprintPreview(planName, e.target.value);
                    }}
                    className="mt-2 h-8 text-xs"
                  />
                ) : null}
                {!canStartToday ? (
                  <p className="text-[11px] text-muted-foreground">
                    Not enough hours left today for your Monday/today allocation — defaulted to tomorrow.
                  </p>
                ) : null}
              </div>
            </div>

            {loadingPreview ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating sprint preview…
              </div>
            ) : previewSchedule ? (
              <div className="space-y-4 border-t border-border pt-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-md border border-border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground">Total sprints</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {previewSchedule.sprintCount}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground">Subjects</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {selectedSubjectIds.length}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground">Study hours</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {formatMinutes(previewSchedule.totalEstMinutes)}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground">Est. completion</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {formatShortDate(previewSchedule.completionDate)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Sprint preview</h3>
                  <Accordion type="single" collapsible defaultValue="sprint-1" className="space-y-2">
                    {previewSchedule.sprints.map((sp) => (
                      <AccordionItem key={sp.sprintNo} value={`sprint-${sp.sprintNo}`}>
                        <AccordionTrigger>
                          <div className="flex flex-1 items-center justify-between pr-3 text-xs sm:text-sm">
                            <span className="font-medium">{sp.title}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {formatShortDate(sp.plannedStartDate)} · Est. {formatMinutes(sp.totalEstMinutes)}
                            </span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2">
                          {sp.days.map((d) => (
                            <div
                              key={d.planDayNo}
                              className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-medium">Day {d.sprintDayNo}</span>
                                <span className="ml-2 text-muted-foreground">
                                  {formatShortDate(d.calendarDate)} ·{" "}
                                  {d.isDayOff
                                    ? "Day off"
                                    : `${d.tasks.length} tasks (${d.purpose})`}
                                </span>
                              </div>
                              <span className="tabular-nums text-muted-foreground">
                                {d.isDayOff ? "Rest" : formatMinutes(d.estMinutes)}
                              </span>
                            </div>
                          ))}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between">
            <Button type="button" variant="outline" onClick={() => setStep(4)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button
              type="button"
              disabled={!planName.trim() || generatingStage !== null}
              onClick={handleGeneratePlan}
            >
              Generate my plan
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Guest Auth Gate Dialog */}
      <Dialog open={showAuthDialog} onOpenChange={setShowAuthDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save your goals and build your plan</DialogTitle>
            <DialogDescription>
              Sign in or create an account to save your selections and generate your personalized weekly sprints. Your Step 1 answers are saved locally.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowAuthDialog(false)}>
              Skip for now
            </Button>
            <Button asChild>
              <Link href="/signup?next=%2Fplanly%2Fdraft">Create account</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/login?next=%2Fplanly%2Fdraft">Sign in</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Discard Draft Dialog */}
      <Dialog open={showDiscardDialog} onOpenChange={setShowDiscardDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard this plan?</DialogTitle>
            <DialogDescription>
              This draft will be permanently removed and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowDiscardDialog(false)}>
              Keep editing
            </Button>
            <Button type="button" variant="destructive" onClick={handleDiscardDraft}>
              Confirm discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Syllabus Version History Dialog */}
      <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Roadmap version history</DialogTitle>
            <DialogDescription>
              Restore any previous customization snapshot before generating your sprints.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between rounded-md border border-border p-3 text-xs"
              >
                <div>
                  <p className="font-medium">
                    Version {v.versionNo} · {v.changeSummary}
                  </p>
                  <p className="text-muted-foreground">
                    {new Date(v.createdAt).toLocaleString()}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleRestoreVersion(v.id)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Generating Plan Interstitial Dialog */}
      <Dialog open={generatingStage !== null}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Creating your personalized roadmap</DialogTitle>
            <DialogDescription>Packing sprints and daily tasks around your schedule…</DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 py-2 text-sm">
            {[
              "Understanding your goals",
              "Estimating preparation time",
              "Arranging the topics",
              "Organising into sprints",
              "Crafting your plan",
            ].map((label, idx) => {
              const done = (generatingStage ?? 0) >= idx;
              return (
                <div key={label} className="flex items-center gap-2.5">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                  ) : (
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className={done ? "font-medium text-foreground" : "text-muted-foreground"}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
