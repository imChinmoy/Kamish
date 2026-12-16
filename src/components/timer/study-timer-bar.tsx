"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Square } from "lucide-react";
import { FocusSessionScene } from "@/components/rive/scenes/FocusSessionScene";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSecondsClock } from "@/lib/utils";
import { toast } from "sonner";
import type { TimerState } from "@/types/planly";

export interface TimerStartDetail {
  planId: number | null;
  taskId: number | null;
  subjectId: number | null;
  taskTitle: string;
}

interface SessionRecord {
  id: number;
  planId: number | null;
  taskId: number | null;
  subjectId: number | null;
  timerState: TimerState;
  activeSeconds: number;
  lastSequence: number;
}

export function dispatchStartTaskTimer(detail: TimerStartDetail) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("planly:start-timer", { detail }));
  }
}

export function StudyTimerBar() {
  const [session, setSession] = React.useState<SessionRecord | null>(null);
  const [taskTitle, setTaskTitle] = React.useState<string>("Active study session");
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [showResumeModal, setShowResumeModal] = React.useState(false);
  const seqRef = React.useRef(0);
  const elapsedRef = React.useRef(0);
  const sessionRef = React.useRef<SessionRecord | null>(null);

  React.useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  React.useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Hydrate existing active/paused session on mount
  React.useEffect(() => {
    let active = true;
    fetch("/api/timer")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.openSession) return;
        const open: SessionRecord = data.openSession;
        // If session was left "running" across a page refresh/tab close, pause it safely without counting offline elapsed wall-time
        if (open.timerState === "running") {
          fetch("/api/timer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "pause",
              sessionId: open.id,
              reason: "paused_tab_closed",
              activeSeconds: open.activeSeconds,
            }),
          }).catch(() => {});
          setSession({ ...open, timerState: "paused_tab_closed" });
          setElapsedSeconds(open.activeSeconds);
          seqRef.current = open.lastSequence;
          setShowResumeModal(true);
        } else if (open.timerState !== "idle") {
          setSession(open);
          setElapsedSeconds(open.activeSeconds);
          seqRef.current = open.lastSequence;
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Listen for task-level "Start Timer" events
  React.useEffect(() => {
    async function onStartEvent(e: Event) {
      const custom = e as CustomEvent<TimerStartDetail>;
      const detail = custom.detail;
      try {
        const res = await fetch("/api/timer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "start",
            planId: detail.planId,
            taskId: detail.taskId,
            subjectId: detail.subjectId,
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          toast.error(err.error || "Could not start timer.");
          return;
        }
        const data = await res.json();
        setSession(data.session);
        setElapsedSeconds(data.session.activeSeconds ?? 0);
        seqRef.current = data.session.lastSequence ?? 0;
        setTaskTitle(detail.taskTitle);
        setShowResumeModal(false);
        toast.success(`Timer started: ${detail.taskTitle}`);
      } catch {
        toast.error("Failed to start study timer.");
      }
    }

    window.addEventListener("planly:start-timer", onStartEvent);
    return () => window.removeEventListener("planly:start-timer", onStartEvent);
  }, []);

  // Tick 1s ONLY when running; send heartbeat every 15s
  React.useEffect(() => {
    if (session?.timerState !== "running") return;

    const tick = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next % 15 === 0 && sessionRef.current) {
          seqRef.current += 1;
          fetch("/api/timer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "heartbeat",
              sessionId: sessionRef.current.id,
              activeSeconds: next,
              sequence: seqRef.current,
            }),
          }).catch(() => {});
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(tick);
  }, [session?.timerState]);

  // Pause safely on tab unload so paused time is never counted
  React.useEffect(() => {
    function handleUnload() {
      const current = sessionRef.current;
      if (current && current.timerState === "running") {
        navigator.sendBeacon(
          "/api/timer",
          new Blob(
            [
              JSON.stringify({
                action: "pause",
                sessionId: current.id,
                reason: "paused_tab_closed",
                activeSeconds: elapsedRef.current,
              }),
            ],
            { type: "application/json" }
          )
        );
      }
    }
    window.addEventListener("pagehide", handleUnload);
    return () => window.removeEventListener("pagehide", handleUnload);
  }, []);

  async function handlePause() {
    if (!session) return;
    const res = await fetch("/api/timer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "pause",
        sessionId: session.id,
        reason: "paused_manual",
        activeSeconds: elapsedSeconds,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setSession(data.session);
    }
  }

  async function handleResume() {
    if (!session) return;
    const res = await fetch("/api/timer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", sessionId: session.id }),
    });
    if (res.ok) {
      const data = await res.json();
      setSession(data.session);
      setShowResumeModal(false);
    }
  }

  async function handleStop() {
    if (!session) return;
    const res = await fetch("/api/timer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "stop",
        sessionId: session.id,
        activeSeconds: elapsedSeconds,
      }),
    });
    if (res.ok) {
      toast.success(`Logged ${formatSecondsClock(elapsedSeconds)} study session.`);
      setSession(null);
      setElapsedSeconds(0);
      setShowResumeModal(false);
      window.dispatchEvent(new Event("planly:progress-changed"));
    }
  }

  function handleReset() {
    setElapsedSeconds(0);
    if (session) {
      seqRef.current += 1;
      fetch("/api/timer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "heartbeat",
          sessionId: session.id,
          activeSeconds: 0,
          sequence: seqRef.current,
        }),
      }).catch(() => {});
    }
  }

  if (!session) return null;

  const isRunning = session.timerState === "running";

  return (
    <>
      <div className="fixed bottom-16 right-4 z-40 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-md lg:bottom-4">
        <div className="flex items-center gap-2.5">
          <FocusSessionScene isActive={isRunning} progress={(elapsedSeconds % 1500) / 15} />
          <div className="max-w-[180px]">
            <p className="truncate text-xs font-medium text-foreground">{taskTitle}</p>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                {formatSecondsClock(elapsedSeconds)}
              </span>
              <Badge variant={isRunning ? "success" : "secondary"} className="text-[10px] px-1.5 py-0">
                {isRunning ? "Running" : "Paused"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 border-l border-border pl-2.5">
          {isRunning ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Pause timer"
              onClick={handlePause}
              className="h-8 w-8"
            >
              <Pause className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Resume timer"
              onClick={handleResume}
              className="h-8 w-8 text-primary"
            >
              <Play className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Reset timer"
            onClick={handleReset}
            className="h-8 w-8"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Stop and save timer"
            onClick={handleStop}
            className="h-8 w-8 text-destructive hover:text-destructive"
          >
            <Square className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Dialog open={showResumeModal} onOpenChange={setShowResumeModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Timer paused</DialogTitle>
            <DialogDescription>
              Your study timer was paused automatically when you left or refreshed the page so idle time was not counted. Recorded active time:{" "}
              <span className="font-mono font-semibold text-foreground">
                {formatSecondsClock(elapsedSeconds)}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleStop}>
              End & save session
            </Button>
            <Button type="button" onClick={handleResume}>
              Resume timer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
