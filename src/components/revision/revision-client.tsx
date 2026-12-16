"use client";

import * as React from "react";
import Link from "next/link";
import { FileText, Layers, Plus, RotateCw } from "lucide-react";
import { TapPillGlide } from "@/components/interactions";
import { EmptyStateScene } from "@/components/rive/scenes/EmptyStateScene";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

interface FlashcardItem {
  id: number;
  topicSlug: string;
  front: string;
  back: string;
  difficulty: string;
  intervalDays: number;
  nextReviewAt: string | Date;
}

interface SheetItem {
  id: number;
  title: string;
  topicSlug: string;
  summary: string;
  sections: Array<{ heading: string; bullets: string[] }>;
  keyTakeaways: string[];
}

export function RevisionClient({
  initialCards,
  initialSheets,
}: {
  initialCards: FlashcardItem[];
  initialSheets: SheetItem[];
}) {
  const [tab, setTab] = React.useState<"cards" | "sheets">("cards");
  const [cards, setCards] = React.useState(initialCards);
  const [flipped, setFlipped] = React.useState(false);
  const [front, setFront] = React.useState("");
  const [back, setBack] = React.useState("");
  const [topicSlug, setTopicSlug] = React.useState("dsa");
  const [creating, setCreating] = React.useState(false);

  const dueCards = cards.filter((c) => new Date(c.nextReviewAt).getTime() <= Date.now());
  const currentCard = dueCards[0] ?? cards[0] ?? null;

  async function rateCard(quality: number) {
    if (!currentCard) return;
    const res = await fetch("/api/revision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ flashcardId: currentCard.id, quality }),
    });
    const data = (await res.json()) as {
      error?: string;
      flashcard?: FlashcardItem;
      xpResult?: { awarded: boolean } | null;
    };
    if (!res.ok || !data.flashcard) {
      toast.error(data.error ?? "Failed to record review.");
      return;
    }
    setCards((prev) => prev.map((c) => (c.id === data.flashcard!.id ? data.flashcard! : c)));
    setFlipped(false);
    toast.success(
      `Scheduled next review in ${data.flashcard.intervalDays}d${
        data.xpResult?.awarded ? " · +XP" : ""
      }`
    );
  }

  async function addFlashcard(e: React.FormEvent) {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/revision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicSlug: topicSlug.trim() || "general",
          front: front.trim(),
          back: back.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string; flashcard?: FlashcardItem };
      if (!res.ok || !data.flashcard) throw new Error(data.error ?? "Could not create card.");
      setCards((prev) => [data.flashcard!, ...prev]);
      setFront("");
      setBack("");
      toast.success("Flashcard added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="type-label text-primary">SM-2 Spaced Repetition &amp; Study Sheets</p>
          <h1 className="type-display">Revision Center</h1>
          <p className="type-secondary">
            Retain concepts long-term with scheduled flashcards and AI-synthesized revision sheets.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/assistant">Generate AI Sheet</Link>
        </Button>
      </div>

      <TapPillGlide
        options={[
          { value: "cards", label: "Flashcards", count: dueCards.length },
          { value: "sheets", label: "Saved Study Sheets", count: initialSheets.length },
        ]}
        value={tab}
        onChange={setTab}
        ariaLabel="Revision tab"
      />

      {tab === "cards" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <section className="rounded-lg border border-border bg-surface p-6">
            {currentCard ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <Badge variant="outline">{currentCard.topicSlug}</Badge>
                  <span className="tabular-nums">
                    {dueCards.length} due now · {cards.length} total cards
                  </span>
                </div>

                <div
                  onClick={() => setFlipped((f) => !f)}
                  className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-lg border border-border bg-surface-elevated/50 p-6 text-center transition-colors hover:border-primary/40"
                >
                  <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    {flipped ? "Answer" : "Prompt (click to reveal)"}
                  </div>
                  <p className="max-w-lg whitespace-pre-wrap text-sm font-medium text-foreground">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button size="sm" variant="outline" onClick={() => setFlipped((f) => !f)}>
                    <RotateCw className="h-3.5 w-3.5" />
                    Flip card
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => void rateCard(1)}>
                      Again
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void rateCard(3)}>
                      Hard
                    </Button>
                    <Button size="sm" onClick={() => void rateCard(4)}>
                      Good
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void rateCard(5)}>
                      Easy
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center">
                <EmptyStateScene variant="sheets" />
                <p className="type-secondary mt-3 text-xs">
                  Create a flashcard or generate an AI study sheet to populate your revision queue.
                </p>
              </div>
            )}
          </section>

          <aside className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
              <Layers className="h-4 w-4 text-primary" />
              <span>Add Flashcard</span>
            </div>
            <form onSubmit={addFlashcard} className="space-y-2.5">
              <Input
                value={topicSlug}
                onChange={(e) => setTopicSlug(e.target.value)}
                placeholder="Topic slug (e.g. graphs, mvcc)"
                className="text-xs"
              />
              <Input
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="Prompt / Question"
                className="text-xs"
              />
              <textarea
                value={back}
                onChange={(e) => setBack(e.target.value)}
                rows={4}
                placeholder="Concise answer / key invariant"
                className="w-full rounded-md border border-border bg-background p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
              />
              <Button type="submit" size="sm" disabled={creating} className="w-full">
                <Plus className="h-3.5 w-3.5" />
                Add card
              </Button>
            </form>
          </aside>
        </div>
      ) : initialSheets.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-12 text-center">
          <EmptyStateScene variant="sheets" />
          <p className="type-secondary mt-3 text-xs">
            No saved study sheets yet. Generate one from any roadmap node or the AI Assistant.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {initialSheets.map((sh) => (
            <article key={sh.id} className="rounded-lg border border-border bg-surface p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="outline" className="text-[10px]">
                    {sh.topicSlug}
                  </Badge>
                  <h2 className="type-card mt-1.5 flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-primary" />
                    {sh.title}
                  </h2>
                </div>
              </div>
              <p className="type-secondary text-xs">{sh.summary}</p>
              {sh.sections.map((sec, idx) => (
                <div key={idx} className="rounded border border-border bg-surface-elevated/40 p-3 text-xs">
                  <div className="font-semibold text-foreground">{sec.heading}</div>
                  <ul className="mt-1 list-disc pl-4 text-[11px] text-muted-foreground">
                    {sec.bullets.map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
