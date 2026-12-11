import {
  emptySectionTheory,
  type SongSectionModel,
  type SongSketchModel,
} from "./song-model";

type StoredSection = Omit<SongSectionModel, "theory">;
export type PendingArrangementSave = Readonly<{
  id: string;
  submitted: string;
}>;
type Draft = {
  base: string;
  sections: readonly StoredSection[];
  pending?: PendingArrangementSave;
};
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

function legacyBaseline(song: SongSketchModel) {
  return JSON.stringify([song.updatedAt, song.sections.map(withoutTheory)]);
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

// If a write fails, remember which durable value it supersedes. A restored
// document must yield to a newer write or removal from another history entry.
type StorageCopy = { local: string | null; supersedes?: string | null };
const storageCopies = new Map<string, StorageCopy>();

// The arrangement PUT can regenerate every database ID. Match editable fields
// in a fixed order to recognize a save completed during a full-page reload.
const arrangementFields = [
  "sectionType",
  "label",
  "orderIndex",
  "totalBeats",
  "chords",
  "melodicNotes",
  "root",
  "quality",
  "chordName",
  "notes",
  "startBeat",
  "durationBeats",
  "parentMode",
  "pitch",
];

function fingerprint(sections: readonly StoredSection[]) {
  return JSON.stringify(sections, arrangementFields);
}

export function arrangementBaseline(song: SongSketchModel) {
  return fingerprint(song.sections);
}

export function sameArrangementContent(
  left: readonly StoredSection[],
  right: readonly StoredSection[],
) {
  return left === right || fingerprint(left) === fingerprint(right);
}

function readStorage(key: string) {
  const copy = storageCopies.get(key);
  try {
    const current = window.sessionStorage.getItem(key);
    if (copy?.supersedes === current) return copy.local;
    if (current === null) storageCopies.delete(key);
    else storageCopies.set(key, { local: current });
    return current;
  } catch {
    return copy?.local ?? null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
      storageCopies.delete(key);
    } else {
      window.sessionStorage.setItem(key, value);
      storageCopies.set(key, { local: value });
    }
    return true;
  } catch {
    const previous = storageCopies.get(key);
    let supersedes =
      previous?.supersedes !== undefined
        ? previous.supersedes
        : (previous?.local ?? null);
    try {
      supersedes = window.sessionStorage.getItem(key);
    } catch {
      // Storage access can fail for reads as well as writes.
    }
    storageCopies.set(key, { local: value, supersedes });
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
  const current = storedDraft(key);
  // The pending PUT's preflight can be newer than the workspace's song props.
  storeDraft(key, {
    base: current?.pending ? current.base : base,
    sections: sections.map(withoutTheory),
    pending: current?.pending,
  });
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

    const marker = value.pending;
    const pending =
      record(marker) &&
      typeof marker.id === "string" &&
      typeof marker.submitted === "string"
        ? { id: marker.id, submitted: marker.submitted }
        : undefined;
    return { base: value.base, sections: value.sections, pending };
  } catch {
    return null;
  }
}

function upgradeScopedBaseline(base: string) {
  // Early lifetime-scoped drafts serialized [updatedAt, sections]. Their
  // creation timestamp is already in the key, so metadata changes are safe.
  if (!base.startsWith('["')) return base;
  try {
    const legacy: unknown = JSON.parse(base);
    if (
      Array.isArray(legacy) &&
      typeof legacy[0] === "string" &&
      Array.isArray(legacy[1]) &&
      legacy[1].every(isStoredSection)
    ) {
      return fingerprint(legacy[1]);
    }
  } catch {
    // An unrecognized baseline still requires explicit conflict resolution.
  }
  return base;
}

export function readArrangementDraft(song: SongSketchModel) {
  const key = arrangementDraftKey(song);
  const base = arrangementBaseline(song);
  const legacyKey = legacyArrangementDraftKey(song);
  let draft = storedDraft(key);
  if (!draft) {
    const legacy = storedDraft(legacyKey);
    // The legacy key didn't distinguish songs whose database ID was reused.
    if (!legacy || legacy.base !== legacyBaseline(song)) return null;
    draft = { base, sections: legacy.sections };
    if (storeDraft(key, draft)) clearArrangementDraft(legacyKey);
  } else {
    const upgraded = upgradeScopedBaseline(draft.base);
    if (upgraded !== draft.base) {
      draft = { ...draft, base: upgraded };
      storeDraft(key, draft);
    }
  }

  if (draft.pending?.submitted === base && draft.base !== base) {
    // The GET observed the submitted arrangement. Keep any edits made since
    // submission, now based on the verified server content. A snapshot already
    // present before the PUT gives no evidence that the request arrived.
    draft = { base, sections: draft.sections };
    storeDraft(key, draft);
  }
  if (!draft.pending && sameArrangementContent(draft.sections, song.sections)) {
    clearSongArrangementDraft(song);
    return null;
  }
  return {
    conflict: draft.base !== base,
    pending: draft.pending ?? null,
    sections: draft.sections.map((section) => ({
      ...section,
      theory: emptySectionTheory,
    })),
  };
}

export function getPendingArrangementSave(song: SongIdentity) {
  return storedDraft(arrangementDraftKey(song))?.pending ?? null;
}

export function isCurrentArrangementSave(
  song: SongIdentity,
  operationId: string,
) {
  return getPendingArrangementSave(song)?.id === operationId;
}

export function beginArrangementSave(
  song: SongSketchModel,
  submitted: readonly SongSectionModel[],
) {
  const id = crypto.getRandomValues(new Uint32Array(4)).join(".");
  const key = arrangementDraftKey(song);
  const latest = storedDraft(key);
  storeDraft(key, {
    base: arrangementBaseline(song),
    // A retry's preflight GET can finish after the user edits the arrangement.
    sections: latest?.sections ?? submitted.map(withoutTheory),
    pending: { id, submitted: fingerprint(submitted) },
  });
  return id;
}

export function abandonArrangementSave(
  song: SongIdentity,
  operationId: string,
  priorPending?: PendingArrangementSave | null,
) {
  const key = arrangementDraftKey(song);
  const draft = storedDraft(key);
  if (!draft || draft.pending?.id !== operationId) return false;
  if (!priorPending && draft.base === fingerprint(draft.sections)) {
    clearSongArrangementDraft(song);
  } else {
    storeDraft(key, { ...draft, pending: priorPending ?? undefined });
  }
  return true;
}

export function acknowledgeArrangementSave(
  previous: SongSketchModel,
  submitted: readonly SongSectionModel[],
  saved: SongSketchModel,
  operationId: string,
) {
  const key = arrangementDraftKey(previous);
  if (arrangementDraftKey(saved) !== key) return false;
  const draft = storedDraft(key);
  if (
    !draft ||
    draft.pending?.id !== operationId ||
    draft.pending.submitted !== fingerprint(submitted)
  )
    return false;

  if (sameArrangementContent(draft.sections, submitted)) {
    clearSongArrangementDraft(previous);
  } else {
    // Local editing continued while this request was in flight. Those changes
    // now build on our own successful save, including any new backend IDs.
    storeDraft(key, {
      sections: draft.sections,
      base: arrangementBaseline(saved),
    });
  }
  return true;
}
