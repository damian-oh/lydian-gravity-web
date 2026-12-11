"use client";

import { useCallback, useLayoutEffect, useMemo, useRef } from "react";

import { useAppShellNavigation } from "@/components/layout/app-shell-navigation";
import {
  arrangementBaseline,
  arrangementDraftKey,
  clearSongArrangementDraft,
  writeArrangementDraft,
} from "./arrangement-draft";
import type { SongSectionModel, SongSketchModel } from "./song-model";

export function useArrangementDraft(
  song: SongSketchModel,
  sections: readonly SongSectionModel[],
  dirty: boolean,
  onDiscard: () => void,
) {
  const { setNavigationGuard } = useAppShellNavigation();
  const key = arrangementDraftKey(song);
  const base = useMemo(() => arrangementBaseline(song), [song]);
  const { userId, id, createdAt } = song;
  const discarded = useRef(false);
  const clearDraft = useCallback(
    () => clearSongArrangementDraft({ userId, id, createdAt }),
    [userId, id, createdAt],
  );
  const discard = useCallback(() => {
    discarded.current = true;
    clearDraft();
    // The destination can take time to load. Any further editing must start
    // from the saved arrangement, after outstanding requests have settled.
    onDiscard();
  }, [clearDraft, onDiscard]);

  useLayoutEffect(() => {
    if (discarded.current) return;
    if (dirty) {
      writeArrangementDraft(key, base, sections);
    } else {
      clearDraft();
    }
  }, [key, base, sections, dirty, clearDraft]);

  useLayoutEffect(() => {
    if (!dirty || discarded.current) return;
    setNavigationGuard({
      message: "Leave this editor and discard unsaved arrangement changes?",
      discard,
    });
    return () => setNavigationGuard(null);
  }, [discard, dirty, setNavigationGuard]);
}
