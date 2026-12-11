"use client";

import { useCallback, useLayoutEffect, useMemo } from "react";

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
) {
  const { setNavigationGuard } = useAppShellNavigation();
  const key = arrangementDraftKey(song);
  const base = useMemo(() => arrangementBaseline(song), [song]);
  const { userId, id, createdAt } = song;
  const clearDraft = useCallback(
    () => clearSongArrangementDraft({ userId, id, createdAt }),
    [userId, id, createdAt],
  );

  useLayoutEffect(() => {
    if (dirty) {
      writeArrangementDraft(key, base, sections);
    } else {
      clearDraft();
    }
  }, [key, base, sections, dirty, clearDraft]);

  useLayoutEffect(() => {
    if (!dirty) return;
    setNavigationGuard({
      message: "Leave this editor and discard unsaved arrangement changes?",
      discard: clearDraft,
    });
    return () => setNavigationGuard(null);
  }, [clearDraft, dirty, setNavigationGuard]);
}
