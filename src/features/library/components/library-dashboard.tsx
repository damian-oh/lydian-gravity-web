"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PanelShell } from "@/components/ui/panel-shell";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { clearSongArrangementDraft } from "@/features/song-editor/lib/arrangement-draft";
import {
  deleteSong,
  listSongs,
  updateSongTitle,
} from "@/features/song-editor/lib/song-api";
import type { SongSummaryModel } from "@/features/song-editor/lib/song-model";

function formatModeLabel(mode: string) {
  return `${mode.charAt(0).toUpperCase()}${mode.slice(1)}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function LibraryDashboard() {
  const { token, user } = useAuth();
  const [songs, setSongs] = useState<readonly SongSummaryModel[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [renamePending, setRenamePending] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SongSummaryModel | null>(
    null,
  );
  const [deletePending, setDeletePending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      if (!token) {
        // Without a token the fetch never fires; surface that instead of
        // sitting on "loading" forever.
        setStatus("error");
        setError("Your session has ended. Sign in again to see your library.");

        return;
      }

      setStatus("loading");
      setError(null);

      void listSongs(token)
        .then((nextSongs) => {
          if (cancelled) {
            return;
          }

          setSongs(nextSongs);
          setStatus("ready");
        })
        .catch((loadError) => {
          if (cancelled) {
            return;
          }

          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the song library.",
          );
          setStatus("error");
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [token]);

  function beginRename(song: SongSummaryModel) {
    setRenamingId(song.id);
    setDraftTitle(song.title);
    setRenameError(null);
    setActionError(null);
  }

  function cancelRename() {
    setRenamingId(null);
    setDraftTitle("");
    setRenameError(null);
  }

  async function commitRename(song: SongSummaryModel) {
    const nextTitle = draftTitle.trim();

    if (!token || nextTitle === "" || nextTitle === song.title) {
      cancelRename();
      return;
    }

    setRenamePending(true);
    setRenameError(null);

    try {
      const response = await updateSongTitle(token, song.id, nextTitle);

      // Merge instead of remapping: the PATCH response has no section_count.
      setSongs((currentSongs) =>
        currentSongs.map((currentSong) =>
          currentSong.id === song.id
            ? {
                ...currentSong,
                title: response.title,
                updatedAt: response.updated_at ?? currentSong.updatedAt,
              }
            : currentSong,
        ),
      );
      cancelRename();
    } catch (renameFailure) {
      setRenameError(
        renameFailure instanceof Error
          ? renameFailure.message
          : "Unable to rename the sketch.",
      );
    } finally {
      setRenamePending(false);
    }
  }

  async function confirmDelete() {
    if (!token || !pendingDelete) {
      setPendingDelete(null);
      return;
    }

    const target = pendingDelete;
    setDeletePending(true);
    setActionError(null);

    try {
      await deleteSong(token, target.id);
      if (user) {
        clearSongArrangementDraft({
          userId: user.id,
          id: target.id,
          createdAt: target.createdAt,
        });
      }
      setSongs((currentSongs) =>
        currentSongs.filter((currentSong) => currentSong.id !== target.id),
      );
    } catch (deleteFailure) {
      setActionError(
        deleteFailure instanceof Error
          ? deleteFailure.message
          : "Unable to delete the sketch.",
      );
    } finally {
      setDeletePending(false);
      setPendingDelete(null);
    }
  }

  const hasSongs = status === "ready" && songs.length > 0;
  const normalizedQuery = query.trim().toLowerCase();
  const visibleSongs = normalizedQuery
    ? songs.filter((song) => song.title.toLowerCase().includes(normalizedQuery))
    : songs;

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={pendingDelete !== null}
        destructive
        title={pendingDelete ? `Delete "${pendingDelete.title}"?` : "Delete?"}
        message="This permanently removes the sketch, its sections, chords, and melody notes."
        confirmLabel={deletePending ? "Deleting..." : "Delete"}
        onConfirm={() => {
          if (!deletePending) {
            void confirmDelete();
          }
        }}
        onCancel={() => {
          if (!deletePending) {
            setPendingDelete(null);
          }
        }}
      />

      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Library
        </h1>
        <Link
          href="/songs/new"
          scroll={false}
          className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-accent/25"
        >
          Create sketch
        </Link>
      </header>

      <PanelShell
        title={
          hasSongs
            ? `${songs.length} saved sketch${songs.length === 1 ? "" : "es"}`
            : undefined
        }
        actions={
          hasSongs ? (
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search sketches"
              aria-label="Search sketches by title"
              className="w-full rounded-full border border-highlight bg-background px-4 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-accent/15 sm:w-56"
            />
          ) : undefined
        }
        bodyClassName="space-y-6"
      >
        {actionError ? (
          <div
            role="alert"
            className="rounded-[1.3rem] border border-rose-500/25 bg-rose-500/10 p-5 text-sm leading-6 text-rose-900 dark:text-rose-100"
          >
            {actionError}
          </div>
        ) : null}

        {status === "loading" ? (
          <p role="status" className="text-sm text-muted">
            Loading sketches…
          </p>
        ) : status === "error" ? (
          <div
            role="alert"
            className="rounded-[1.3rem] border border-rose-500/25 bg-rose-500/10 p-5 text-sm leading-6 text-rose-900 dark:text-rose-100"
          >
            {error}
          </div>
        ) : songs.length === 0 ? (
          <p className="text-sm text-muted">No sketches yet.</p>
        ) : visibleSongs.length === 0 ? (
          <p role="status" className="text-sm wrap-anywhere text-muted">
            No sketches match &ldquo;{query.trim()}&rdquo;.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleSongs.map((song) => {
              const renaming = renamingId === song.id;

              return (
                <div
                  key={song.id}
                  className="flex min-w-0 flex-col rounded-[1.35rem] border border-highlight bg-background p-4 transition hover:border-accent/30 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    {renaming ? (
                      <div className="min-w-0 flex-1 space-y-2">
                        <input
                          type="text"
                          value={draftTitle}
                          autoFocus
                          disabled={renamePending}
                          maxLength={200}
                          aria-label="Sketch title"
                          onChange={(event) =>
                            setDraftTitle(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void commitRename(song);
                            } else if (event.key === "Escape") {
                              event.preventDefault();
                              cancelRename();
                            }
                          }}
                          className="w-full rounded-[0.95rem] border border-highlight bg-surface px-3 py-2 text-base font-semibold text-foreground focus:border-accent/40 focus:outline-none focus:ring-4 focus:ring-accent/15 disabled:opacity-60"
                        />
                        {renameError ? (
                          <p role="alert" className="text-sm text-rose-500">
                            {renameError}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <Link
                        href={`/songs/${song.id}`}
                        scroll={false}
                        className="min-w-0 max-w-full rounded-[0.95rem] focus:outline-none focus:ring-4 focus:ring-accent/15"
                      >
                        <p className="truncate text-lg font-semibold tracking-tight text-foreground">
                          {song.title}
                        </p>
                        <p className="mt-2 text-sm text-muted">
                          {song.masterTonalCenter}{" "}
                          {formatModeLabel(song.masterMode)}
                        </p>
                      </Link>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full border border-highlight bg-surface px-2 py-1 text-xs font-semibold text-muted sm:px-3">
                      {song.tempoBpm} BPM
                    </span>
                    <span className="rounded-full border border-highlight bg-surface px-2 py-1 text-xs font-semibold text-muted sm:px-3">
                      {song.timeSignature}
                    </span>
                    <span className="rounded-full border border-highlight bg-surface px-2 py-1 text-xs font-semibold text-muted sm:px-3">
                      {song.sectionCount}{" "}
                      {song.sectionCount === 1 ? "section" : "sections"}
                    </span>
                  </div>

                  <p className="mt-3 mb-4 text-xs text-muted">
                    Updated {formatDate(song.updatedAt)}
                  </p>

                  <div className="mt-auto flex flex-wrap gap-2 border-t border-highlight pt-4">
                    {renaming ? (
                      <>
                        <button
                          type="button"
                          disabled={renamePending}
                          onClick={() => void commitRename(song)}
                          className="rounded-full bg-accent px-2 py-2 text-sm font-semibold sm:px-3 text-slate-950 transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {renamePending ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          disabled={renamePending}
                          onClick={cancelRename}
                          className="rounded-full border border-highlight bg-surface px-2 py-2 text-sm font-semibold sm:px-3 text-muted transition hover:text-foreground focus:outline-none focus:ring-4 focus:ring-accent/20 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href={`/songs/${song.id}`}
                          scroll={false}
                          className="rounded-full border border-accent/35 bg-accent-soft px-2 py-2 text-sm font-semibold sm:px-3 text-foreground transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-accent/25"
                        >
                          Open
                        </Link>
                        <button
                          type="button"
                          onClick={() => beginRename(song)}
                          className="rounded-full border border-highlight bg-surface px-2 py-2 text-sm font-semibold sm:px-3 text-muted transition hover:border-accent/30 hover:text-foreground focus:outline-none focus:ring-4 focus:ring-accent/20"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setPendingDelete(song);
                          }}
                          className="rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-2 text-sm font-semibold sm:px-3 text-rose-950 transition hover:brightness-95 focus:outline-none focus:ring-4 focus:ring-rose-500/20 dark:text-rose-100"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PanelShell>
    </div>
  );
}
