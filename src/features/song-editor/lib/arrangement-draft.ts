import {
  emptySectionTheory,
  type SongSectionModel,
  type SongSketchModel,
} from "./song-model";

type StoredSection = Omit<SongSectionModel, "theory">;
type Draft = { base: string; sections: readonly StoredSection[] };
type SongIdentity = Pick<SongSketchModel, "userId" | "id" | "createdAt">;

function legacyArrangementDraftKey(song: SongIdentity) {
  return `lydian-gravity.arrangement.v1.${song.userId}.${song.id}`;
}

export function arrangementDraftKey(song: SongIdentity) {
  return `lydian-gravity.arrangement.v2.${song.userId}.${song.id}.${song.createdAt}`;
}

function withoutTheory(section: SongSectionModel) {
  return { ...section, theory: undefined };
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function hasNumbers(item: Record<string, unknown>, keys: string[]) {
  return keys.every((key) => Number.isFinite(item[key]));
}

function isTimedEvent(item: unknown): item is Record<string, unknown> {
  return (
    record(item) &&
    hasNumbers(item, ["id", "sectionId", "startBeat", "durationBeats"])
  );
}

function isChord(chord: unknown) {
  if (!isTimedEvent(chord) || !Number.isFinite(chord.orderIndex)) return false;
  return (
    ["root", "quality", "chordName", "parentMode"].every(
      (key) => typeof chord[key] === "string",
    ) &&
    Array.isArray(chord.notes) &&
    chord.notes.every((note) => typeof note === "string")
  );
}

function isStoredSection(section: unknown): section is StoredSection {
  return (
    record(section) &&
    hasNumbers(section, ["id", "songSketchId", "orderIndex"]) &&
    ["A", "B", "C", "D"].includes(String(section.sectionType)) &&
    typeof section.label === "string" &&
    typeof section.totalBeats === "number" &&
    section.totalBeats > 0 &&
    Array.isArray(section.chords) &&
    section.chords.every(isChord) &&
    Array.isArray(section.melodicNotes) &&
    section.melodicNotes.every(
      (note) => isTimedEvent(note) && Number.isFinite(note.pitch),
    )
  );
}

// Keep edits available within this document if session storage is unavailable.
const memoryDrafts = new Map<string, string>();

export function arrangementBaseline(song: SongSketchModel) {
  // Include sections as well as the timestamp for two saves in the same second.
  return JSON.stringify([song.updatedAt, song.sections.map(withoutTheory)]);
}

function readStorage(key: string) {
  return memoryDrafts.get(key) ?? window.sessionStorage.getItem(key);
}

function writeStorage(key: string, value: string | null) {
  if (value === null) memoryDrafts.delete(key);
  else memoryDrafts.set(key, value);
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function storeDraft(key: string, draft: Draft) {
  return writeStorage(key, JSON.stringify(draft));
}

export function writeArrangementDraft(
  key: string,
  base: string,
  sections: readonly SongSectionModel[],
) {
  storeDraft(key, { base, sections: sections.map(withoutTheory) });
}

export function clearArrangementDraft(key: string) {
  writeStorage(key, null);
}

export function clearSongArrangementDraft(song: SongIdentity) {
  clearArrangementDraft(arrangementDraftKey(song));
  clearArrangementDraft(legacyArrangementDraftKey(song));
}

function storedDraft(key: string): Draft | null {
  try {
    const value: unknown = JSON.parse(readStorage(key) ?? "null");
    if (
      !record(value) ||
      typeof value.base !== "string" ||
      !Array.isArray(value.sections) ||
      !value.sections.length ||
      !value.sections.every(isStoredSection)
    ) {
      return null;
    }

    return { base: value.base, sections: value.sections };
  } catch {
    return null;
  }
}

export function readArrangementDraft(song: SongSketchModel) {
  const key = arrangementDraftKey(song);
  const base = arrangementBaseline(song);
  const legacyKey = legacyArrangementDraftKey(song);
  let draft = storedDraft(key);
  if (!draft) {
    const legacy = storedDraft(legacyKey);
    // The legacy key didn't distinguish songs whose database ID was reused.
    if (!legacy || legacy.base !== base) return null;
    draft = { base, sections: legacy.sections };
    if (storeDraft(key, draft)) clearArrangementDraft(legacyKey);
  }

  return {
    conflict: draft.base !== base,
    sections: draft.sections.map((section) => ({
      ...section,
      theory: emptySectionTheory,
    })),
  };
}

export function acknowledgeArrangementSave(
  previous: SongSketchModel,
  submitted: readonly SongSectionModel[],
  saved: SongSketchModel,
) {
  const key = arrangementDraftKey(previous);
  if (arrangementDraftKey(saved) !== key) return;
  const draft = storedDraft(key);
  if (!draft || draft.base !== arrangementBaseline(previous)) return;

  if (
    JSON.stringify(draft.sections) ===
    JSON.stringify(submitted.map(withoutTheory))
  ) {
    clearSongArrangementDraft(previous);
  } else {
    // Local editing continued while this request was in flight.
    storeDraft(key, {
      sections: draft.sections,
      base: arrangementBaseline(saved),
    });
  }
}
