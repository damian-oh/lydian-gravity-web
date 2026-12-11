"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { PanelShell } from "@/components/ui/panel-shell";
import { getStoredAuthToken } from "@/features/auth/lib/auth-token";
import { useAuth } from "@/features/auth/providers/auth-provider";
import {
  arrangementDraftKey,
  clearSongArrangementDraft,
  readArrangementDraft,
} from "@/features/song-editor/lib/arrangement-draft";
import { saveArrangement } from "@/features/song-editor/lib/save-arrangement";
import { getSong } from "@/features/song-editor/lib/song-api";
import type { SongSketchModel } from "@/features/song-editor/lib/song-model";

import { SongEditorWorkspace } from "./song-editor-workspace";

// Reopening a sketch during an earlier editor's PUT must read the committed
// version before comparing the server arrangement to a recovered draft.
const pendingSaves = new Map<string, ReturnType<typeof saveArrangement>>();

export function SongEditorLoader({ songId }: Readonly<{ songId: string }>) {
  const { token, user, refreshCurrentUser } = useAuth();
  const accountSongKey = `${user?.id}:${songId}`;
  const [visit, setVisit] = useState<number | null>(0);
  const reopen = useCallback(() => setVisit((last) => (last ?? 0) + 1), []);
  useLayoutEffect(() => {
    function pageHidden(event: PageTransitionEvent) {
      // A cached document can outlive edits and discards in other history
      // entries. Detach its workspace before it freezes with stale state.
      if (event.persisted) flushSync(() => setVisit(null));
    }
    function pageShown(event: PageTransitionEvent) {
      if (!event.persisted) return;
      if (getStoredAuthToken() !== token) {
        // The newer document may have signed out or switched accounts.
        // The authenticated shell opens a fresh editor after the profile check.
        flushSync(() => {
          void refreshCurrentUser();
        });
      } else {
        flushSync(reopen);
      }
    }
    window.addEventListener("pagehide", pageHidden);
    window.addEventListener("pageshow", pageShown);
    return () => {
      window.removeEventListener("pagehide", pageHidden);
      window.removeEventListener("pageshow", pageShown);
    };
  }, [refreshCurrentUser, reopen, token]);

  if (visit === null) return null;
  return (
    <EditorForSong
      key={`${accountSongKey}:${visit}`}
      accountSongKey={accountSongKey}
      songId={songId}
      token={token}
      onDiscard={reopen}
    />
  );
}

function EditorForSong({
  accountSongKey,
  songId,
  token,
  onDiscard,
}: Readonly<{
  accountSongKey: string;
  songId: string;
  token: string | null;
  onDiscard: () => void;
}>) {
  const [song, setSong] = useState<SongSketchModel | null>(null);
  const [draft, setDraft] =
    useState<ReturnType<typeof readArrangementDraft>>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const active = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      if (!token) {
        // Without a token the fetch never fires; surface that instead of
        // sitting on "loading" forever.
        setStatus("error");
        setError("Your session has ended. Sign in again to open this sketch.");

        return;
      }

      setStatus("loading");
      setError(null);

      void Promise.resolve(pendingSaves.get(accountSongKey))
        // A failed save leaves its local draft intact for recovery.
        .catch(() => undefined)
        .then(() => (cancelled ? undefined : getSong(token, songId)))
        .then((loadedSong) => {
          if (cancelled || !loadedSong) {
            return;
          }

          setDraft(readArrangementDraft(loadedSong));
          setSong(loadedSong);
          setStatus("ready");
        })
        .catch((loadError) => {
          if (cancelled) {
            return;
          }

          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load this song.",
          );
          setStatus("error");
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [accountSongKey, songId, token]);

  if (status === "loading") {
    return (
      <PanelShell
        eyebrow="Loading Song"
        title="Opening editor"
        description="Loading your sketch…"
        bodyClassName="text-sm font-semibold text-muted"
      >
        Loading...
      </PanelShell>
    );
  }

  if (status === "error" || !song || !token) {
    return (
      <PanelShell
        eyebrow="Song Error"
        title="Unable to open this sketch"
        description={error ?? "Head back to the library and try again."}
        bodyClassName="space-y-4"
      >
        <Link
          href="/library"
          scroll={false}
          className="inline-flex rounded-full border border-highlight/80 bg-surface px-5 py-3 text-sm font-semibold text-foreground/72 transition hover:border-accent/30 hover:text-foreground focus:outline-none focus:ring-4 focus:ring-accent/20"
        >
          Back to Library
        </Link>
      </PanelShell>
    );
  }

  if (draft?.conflict) {
    return (
      <PanelShell
        eyebrow="Unsaved changes"
        title={song.title}
        description="This sketch changed after your local edits. Choose the arrangement to open."
        bodyClassName="flex flex-wrap gap-3"
      >
        <button
          type="button"
          onClick={() => {
            clearSongArrangementDraft(song);
            setDraft({ ...draft, conflict: false, pending: null });
          }}
          className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-slate-950 focus-visible:ring-4 focus-visible:ring-accent/40"
        >
          Restore local draft
        </button>
        <button
          type="button"
          onClick={() => {
            clearSongArrangementDraft(song);
            setDraft(null);
          }}
          className="rounded-full border border-highlight bg-surface px-5 py-3 text-sm font-semibold text-foreground focus-visible:ring-4 focus-visible:ring-accent/40"
        >
          Discard draft and open saved sketch
        </button>
      </PanelShell>
    );
  }

  return (
    <SongEditorWorkspace
      key={arrangementDraftKey(song)}
      song={song}
      initialDraftSections={draft?.sections}
      hasUnconfirmedSave={Boolean(draft?.pending)}
      onDiscard={onDiscard}
      onSaveArrangement={async (sections) => {
        const save = saveArrangement(token, song, sections, () => active.current);
        pendingSaves.set(accountSongKey, save);
        try {
          const result = await save;
          if (!active.current || !result) return false;
          setSong(result.song);
          setDraft(result.draft);
          if (result.error) throw new Error(result.error);
          return !result.draft?.conflict;
        } finally {
          if (pendingSaves.get(accountSongKey) === save) {
            pendingSaves.delete(accountSongKey);
          }
        }
      }}
    />
  );
}
