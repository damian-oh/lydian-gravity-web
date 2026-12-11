"use client";

import { useEffect, useState } from "react";

import { PanelShell } from "@/components/ui/panel-shell";
import { useAuth } from "@/features/auth/providers/auth-provider";
import {
  formatChordSourceLabel,
  getChordSourceKind,
} from "@/features/song-editor/lib/chord-catalog";
import { requestNextSteps } from "@/features/song-editor/lib/song-api";
import type {
  SongChord,
  SongSketchModel,
  SongSectionModel,
} from "@/features/song-editor/lib/song-model";
import { cn } from "@/lib/cn";

const suggestionToneClassName = {
  grounded:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
  lift: "border-sky-500/25 bg-sky-500/10 text-sky-950 dark:text-sky-100",
  borrowed:
    "border-amber-500/25 bg-amber-500/12 text-amber-950 dark:text-amber-100",
  release:
    "border-violet-500/25 bg-violet-500/10 text-violet-950 dark:text-violet-100",
} as const;

type TheoryPanelProps = Readonly<{
  song: SongSketchModel;
  masterMode: string;
  section: SongSectionModel;
  sectionLabel: string;
  selectedChord: SongChord | null;
  selectedNoteId: number | null;
}>;

export function TheoryPanel({
  song,
  masterMode,
  section,
  sectionLabel,
  selectedChord,
  selectedNoteId,
}: TheoryPanelProps) {
  const { token } = useAuth();
  const [theory, setTheory] = useState(section.theory);
  const [activeSuggestionId, setActiveSuggestionId] = useState(
    section.theory.suggestedChords[0]?.id ?? "",
  );
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setTheory(section.theory);
      setActiveSuggestionId(section.theory.suggestedChords[0]?.id ?? "");
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [section.id, section.theory]);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    // Debounced: the section object gets a fresh identity on every edit, and
    // firing a POST per keystroke floods the API for intermediate states.
    const timeoutId = window.setTimeout(() => {
      setIsLoadingSuggestions(true);
      setSuggestionError(null);

      void requestNextSteps(
        token,
        song,
        section,
        selectedChord?.id ?? null,
        selectedNoteId,
        controller.signal,
      )
        .then((nextTheory) => {
          if (cancelled) {
            return;
          }

          setTheory(nextTheory);
          setActiveSuggestionId(nextTheory.suggestedChords[0]?.id ?? "");
        })
        .catch((error) => {
          if (cancelled) {
            return;
          }

          setSuggestionError(
            error instanceof Error
              ? error.message
              : "Unable to load suggestions.",
          );
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoadingSuggestions(false);
          }
        });
    }, 400);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [section, selectedChord?.id, selectedNoteId, song, token]);

  const activeSuggestion =
    theory.suggestedChords.find(
      (suggestion) => suggestion.id === activeSuggestionId,
    ) ?? theory.suggestedChords[0];

  return (
    <PanelShell
      title={`Theory · section ${sectionLabel}`}
      bodyClassName="space-y-4"
    >
      {selectedChord ? (
        <div className="rounded-[1.35rem] border border-highlight bg-background p-4">
          <p className="text-xs font-semibold text-muted">Selected chord</p>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xl font-semibold text-foreground">
                {selectedChord.chordName}
              </p>
              <p className="mt-1 text-sm text-muted">
                {selectedChord.notes.join(" • ")}
              </p>
            </div>

            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold",
                getChordSourceKind(selectedChord.parentMode, masterMode) ===
                  "diatonic"
                  ? "border border-highlight bg-surface text-muted"
                  : getChordSourceKind(selectedChord.parentMode, masterMode) ===
                      "secondaryDominant"
                    ? "border border-sky-500/25 bg-sky-500/10 text-sky-950 dark:text-sky-100"
                    : "border border-amber-500/25 bg-amber-500/10 text-amber-950 dark:text-amber-100",
              )}
            >
              {formatChordSourceLabel(selectedChord.parentMode, masterMode)}
            </span>
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        {isLoadingSuggestions ? (
          <p role="status" className="text-sm text-muted">
            Loading suggestions…
          </p>
        ) : suggestionError ? (
          <p
            role="alert"
            className="rounded-[1.3rem] border border-rose-500/25 bg-rose-500/10 p-4 text-sm leading-6 text-rose-900 dark:text-rose-100"
          >
            {suggestionError}
          </p>
        ) : activeSuggestion ? (
          <>
            <p className="text-xs font-semibold text-muted">Chord suggestions</p>
            <div className="flex flex-wrap gap-2">
              {theory.suggestedChords.map((suggestion) => (
                <button
                  key={suggestion.id}
                  type="button"
                  aria-pressed={activeSuggestion.id === suggestion.id}
                  onClick={() => setActiveSuggestionId(suggestion.id)}
                  className={cn(
                    "rounded-full border px-3 py-2 text-sm font-semibold underline-offset-4 transition focus:outline-none focus:ring-4 focus:ring-accent/15 aria-pressed:underline",
                    activeSuggestion.id === suggestion.id
                      ? suggestionToneClassName[suggestion.tension]
                      : "border-highlight bg-surface text-muted hover:border-accent/25 hover:text-foreground",
                  )}
                >
                  {suggestion.chordName}
                </button>
              ))}
            </div>

            <p
              className={cn(
                "rounded-[1.3rem] border p-4 text-sm leading-6",
                suggestionToneClassName[activeSuggestion.tension],
              )}
            >
              {activeSuggestion.reason}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">
            {selectedChord
              ? "No chord suggestions yet."
              : "Add a chord for suggestions."}
          </p>
        )}
      </div>

      {theory.melodyPrompt ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted">Melody</p>
          <p className="rounded-[1.2rem] border border-highlight bg-background p-4 text-sm leading-6 text-muted">
            {theory.melodyPrompt}
          </p>
        </div>
      ) : null}

      {theory.rhythmicPrompt ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted">Rhythm</p>
          <p className="rounded-[1.2rem] border border-highlight bg-background p-4 text-sm leading-6 text-muted">
            {theory.rhythmicPrompt}
          </p>
        </div>
      ) : null}

      {theory.interchangeInsight ? (
        <div className="rounded-[1.2rem] border border-amber-500/25 bg-amber-500/10 p-4 text-amber-950 dark:text-amber-100">
          <p className="text-xs font-semibold">Modal interchange</p>
          <p className="mt-2 text-sm leading-6">{theory.interchangeInsight}</p>
        </div>
      ) : null}
    </PanelShell>
  );
}
