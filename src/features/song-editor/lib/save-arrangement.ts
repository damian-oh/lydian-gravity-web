import { ApiError } from "@/lib/api/api-client";
import {
  abandonArrangementSave,
  acknowledgeArrangementSave,
  arrangementBaseline,
  arrangementDraftKey,
  beginArrangementSave,
  getPendingArrangementSave,
  isCurrentArrangementSave,
  readArrangementDraft,
  sameArrangementContent,
} from "./arrangement-draft";
import { getSong, saveSongArrangement } from "./song-api";
import type { SongSectionModel, SongSketchModel } from "./song-model";

export const unconfirmedSaveMessage =
  "The save could not be confirmed. Your edits are kept in this tab. Choose Save to retry.";

function openArrangement(song: SongSketchModel, error?: string) {
  return { song, draft: readArrangementDraft(song), error };
}

export async function saveArrangement(
  token: string,
  song: SongSketchModel,
  sections: readonly SongSectionModel[],
  isEditorActive: () => boolean,
) {
  if (!isEditorActive()) return null;
  let previous = song;
  let pending = getPendingArrangementSave(song);

  // An explicit retry can follow an offline verification. Check for remote
  // edits before issuing another PUT, even if the editor stayed mounted.
  if (pending) {
    let remote: SongSketchModel;
    try {
      remote = await getSong(token, song.id);
    } catch {
      return isCurrentArrangementSave(song, pending.id)
        ? openArrangement(song, unconfirmedSaveMessage)
        : null;
    }
    if (!isEditorActive() || !isCurrentArrangementSave(song, pending.id)) {
      return null;
    }
    if (arrangementDraftKey(remote) !== arrangementDraftKey(song)) {
      return openArrangement(remote);
    }
    const revision = arrangementBaseline(remote);
    if (revision !== arrangementBaseline(song)) {
      if (
        revision !== pending.submitted ||
        sameArrangementContent(remote.sections, sections)
      ) {
        return openArrangement(remote);
      }
      // The previous PUT succeeded. This click submits edits made after it.
      pending = null;
    }
    previous = remote;
  }

  const operation = beginArrangementSave(previous, sections);
  let saved: SongSketchModel;
  try {
    saved = await saveSongArrangement(token, previous.id, sections);
  } catch (error) {
    if (!isCurrentArrangementSave(previous, operation)) return null;
    if (
      error instanceof ApiError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 408
    ) {
      abandonArrangementSave(previous, operation, pending);
      return openArrangement(previous, error.message);
    }

    // A fresh editor will verify the stored marker with its current session.
    if (!isEditorActive()) return null;

    // A lost reply can follow a committed PUT. Only a fresh read may
    // acknowledge the submitted snapshot or reveal a conflicting arrangement.
    let remote: SongSketchModel;
    try {
      remote = await getSong(token, previous.id);
    } catch {
      return isCurrentArrangementSave(previous, operation)
        ? openArrangement(previous, unconfirmedSaveMessage)
        : null;
    }
    if (!isCurrentArrangementSave(previous, operation)) return null;
    const result = openArrangement(remote);
    return result.draft?.pending && !result.draft.conflict
      ? { ...result, error: unconfirmedSaveMessage }
      : result;
  }

  return acknowledgeArrangementSave(previous, sections, saved, operation)
    ? openArrangement(saved)
    : null;
}
