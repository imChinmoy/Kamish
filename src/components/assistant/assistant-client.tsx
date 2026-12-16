"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Bot, FileText, MessageSquare, Plus, Send, Sparkles } from "lucide-react";
import { ButtonToProgress, TapPillGlide, type ActionButtonStatus } from "@/components/interactions";
import { EmptyStateScene } from "@/components/rive/scenes/EmptyStateScene";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { sanitizeInternalHref } from "@/lib/security";
import { toast } from "sonner";

type ContextKind = "general" | "roadmap" | "dsa" | "system_design" | "project" | "placement" | "resume";

interface MessageItem {
  id: number;
  role: "user" | "assistant";
  content: string;
  structuredPayload?: {
    actionItems?: string[];
    recommendedLinks?: Array<{ label: string; href: string }>;
  } | null;
}

interface ConversationItem {
  id: number;
  title: string;
  contextType: string;
  updatedAt: string | Date;
}

interface StudySheetItem {
  id: number;
  title: string;
  topicSlug: string;
  summary: string;
  sections: Array<{ heading: string; bullets: string[] }>;
  keyTakeaways: string[];
}

const CONTEXT_OPTIONS: Array<{ value: ContextKind; label: string }> = [
  { value: "general", label: "General" },
  { value: "roadmap", label: "Roadmap" },
  { value: "dsa", label: "DSA" },
  { value: "system_design", label: "System Design" },
  { value: "project", label: "Projects" },
  { value: "placement", label: "Placement" },
  { value: "resume", label: "Resume" },
];

export function AssistantClient({
  initialConversations,
  initialMessages,
  initialSheets,
  defaultContext,
  defaultSlug,
  defaultTopic,
}: {
  initialConversations: ConversationItem[];
  initialMessages: MessageItem[];
  initialSheets: StudySheetItem[];
  defaultContext?: ContextKind;
  defaultSlug?: string;
  defaultTopic?: string;
}) {
  const [conversations, setConversations] = React.useState(initialConversations);
  const [activeConvId, setActiveConvId] = React.useState<number | undefined>(
    initialConversations[0]?.id
  );
  const [messages, setMessages] = React.useState<MessageItem[]>(initialMessages);
  const [contextType, setContextType] = React.useState<ContextKind>(defaultContext ?? "general");
  const [prompt, setPrompt] = React.useState(() =>
    defaultTopic
      ? `Explain ${defaultTopic} clearly with mental models, edge cases, and practical exercises.`
      : ""
  );
  const [sending, setSending] = React.useState(false);

  const [sheets, setSheets] = React.useState(initialSheets);
  const [sheetTopic, setSheetTopic] = React.useState(defaultTopic ?? "");
  const [sheetFocus, setSheetFocus] = React.useState("");
  const [sheetStatus, setSheetStatus] = React.useState<ActionButtonStatus>("idle");

  async function selectConversation(convId: number) {
    setActiveConvId(convId);
    const res = await fetch(`/api/ai/chat?conversationId=${convId}`);
    if (res.ok) {
      const data = (await res.json()) as { messages: MessageItem[] };
      setMessages(data.messages ?? []);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || sending) return;
    const text = prompt.trim();
    setSending(true);
    setPrompt("");
    setMessages((prev) => [...prev, { id: Date.now(), role: "user", content: text }]);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId,
          contextType,
          contextSlug: defaultSlug,
          message: text,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        conversationId?: number;
        message?: MessageItem;
      };
      if (!res.ok || !data.message) throw new Error(data.error ?? "Failed to reach Groq AI.");

      if (!activeConvId && data.conversationId) {
        setActiveConvId(data.conversationId);
        setConversations((prev) => [
          {
            id: data.conversationId!,
            title: text.slice(0, 60),
            contextType,
            updatedAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      setMessages((prev) => [...prev, data.message!]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate AI reply.");
    } finally {
      setSending(false);
    }
  }

  async function handleGenerateSheet() {
    if (!sheetTopic.trim()) {
      toast.error("Enter a topic title first.");
      return;
    }
    setSheetStatus("running");
    try {
      const slug = sheetTopic
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "study_sheet",
          payload: {
            topicSlug: slug || "engineering-topic",
            topicTitle: sheetTopic.trim(),
            focusArea: sheetFocus.trim() || undefined,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; sheet?: StudySheetItem };
      if (!res.ok || !data.sheet) throw new Error(data.error ?? "Study sheet generation failed.");
      setSheets((prev) => [data.sheet!, ...prev]);
      setSheetStatus("success");
      setSheetTopic("");
      setSheetFocus("");
      toast.success("Study sheet saved with 3 flashcards!");
      setTimeout(() => setSheetStatus("idle"), 1600);
    } catch (err) {
      setSheetStatus("error");
      toast.error(err instanceof Error ? err.message : "Failed to create study sheet.");
      setTimeout(() => setSheetStatus("idle"), 2000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="type-label text-primary">Powered by Groq (`openai/gpt-oss-120b`)</p>
          <h1 className="type-display">AI Learning Assistant</h1>
          <p className="type-secondary max-w-2xl">
            Context-aware engineering mentorship grounded in your roadmaps, weak DSA areas, and study goals.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setActiveConvId(undefined);
            setMessages([]);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          New thread
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[240px_1fr_340px]">
        {/* Thread History */}
        <aside className="rounded-lg border border-border bg-surface p-3">
          <div className="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold text-foreground">
            <MessageSquare className="h-3.5 w-3.5 text-primary" />
            Recent Threads
          </div>
          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-muted-foreground">No saved threads yet.</p>
          ) : (
            <div className="space-y-1">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void selectConversation(c.id)}
                  className={cn(
                    "w-full rounded-md px-2.5 py-2 text-left text-xs transition-colors",
                    activeConvId === c.id
                      ? "bg-primary/12 font-medium text-foreground"
                      : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                  )}
                >
                  <div className="truncate">{c.title}</div>
                  <div className="text-[10px] uppercase opacity-75">{c.contextType}</div>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Active Conversation */}
        <section className="flex min-h-[540px] flex-col rounded-lg border border-border bg-surface">
          <div className="border-b border-border p-3">
            <TapPillGlide
              options={CONTEXT_OPTIONS}
              value={contextType}
              onChange={setContextType}
              ariaLabel="AI prompt context"
            />
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="py-10 text-center">
                <EmptyStateScene variant="sheets" />
                <h2 className="type-card mt-3">Ask anything about code, architecture, or career</h2>
                <p className="type-secondary mx-auto mt-1 max-w-md text-xs">
                  Your prompt automatically carries your current roadmap progress and weak areas.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {[
                    "Which roadmap should I prioritize next based on my progress?",
                    "Explain Consistent Hashing with virtual nodes & a Go/TS sketch",
                    "Give me a 7-day plan to improve Dynamic Programming",
                  ].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setPrompt(s)}
                      className="rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs hover:border-primary/40"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "rounded-lg border p-3.5 text-xs leading-relaxed",
                    m.role === "user"
                      ? "ml-8 border-primary/30 bg-primary/8"
                      : "mr-4 border-border bg-surface-elevated/50"
                  )}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {m.role === "assistant" ? <Bot className="h-3 w-3 text-primary" /> : null}
                    {m.role === "assistant" ? "KAMISH AI" : "You"}
                  </div>
                  <div className="whitespace-pre-wrap text-foreground">{m.content}</div>

                  {m.structuredPayload?.actionItems &&
                  m.structuredPayload.actionItems.length > 0 ? (
                    <div className="mt-3 border-t border-border pt-2.5">
                      <div className="mb-1 text-[10px] font-semibold uppercase text-primary">
                        Next Action Items
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
                        {m.structuredPayload.actionItems.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {m.structuredPayload?.recommendedLinks &&
                  m.structuredPayload.recommendedLinks.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.structuredPayload.recommendedLinks.map((lnk, i) => (
                        <Link
                          key={i}
                          href={sanitizeInternalHref(lnk.href, "/explore")}
                          className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] font-medium text-primary hover:border-primary/50"
                        >
                          {lnk.label}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t border-border p-3">
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`Ask KAMISH AI (${contextType})…`}
              disabled={sending}
              className="text-xs"
            />
            <Button type="submit" size="sm" disabled={sending || !prompt.trim()}>
              <Send className="h-3.5 w-3.5" />
              {sending ? "Thinking…" : "Send"}
            </Button>
          </form>
        </section>

        {/* Right Column: Instant AI Study Sheet Builder */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              <h2 className="type-card">Generate Study Sheet</h2>
            </div>
            <p className="mt-1 type-meta">
              Synthesizes structured revision notes, code examples, and 3 SM-2 flashcards.
            </p>
            <div className="mt-3 space-y-2.5">
              <Input
                value={sheetTopic}
                onChange={(e) => setSheetTopic(e.target.value)}
                placeholder="Topic e.g. Monotonic Stack or MVCC"
                className="text-xs"
              />
              <Input
                value={sheetFocus}
                onChange={(e) => setSheetFocus(e.target.value)}
                placeholder="Optional focus (e.g. edge cases)"
                className="text-xs"
              />
              <ButtonToProgress
                idleLabel="Create Study Sheet"
                runningLabel="Generating…"
                successLabel="Saved to Revision"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                status={sheetStatus}
                onAction={handleGenerateSheet}
                className="w-full"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="type-card">Saved Study Sheets</h3>
              <Link href="/revision" className="text-[11px] text-primary hover:underline">
                Open Revision →
              </Link>
            </div>
            {sheets.length === 0 ? (
              <p className="text-xs text-muted-foreground">No study sheets saved yet.</p>
            ) : (
              <div className="space-y-2.5">
                {sheets.slice(0, 4).map((sh) => (
                  <div
                    key={sh.id}
                    className="rounded-md border border-border bg-surface-elevated/40 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{sh.title}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {sh.sections.length} sec
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                      {sh.summary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
