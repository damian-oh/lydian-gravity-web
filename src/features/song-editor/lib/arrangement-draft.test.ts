import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  acknowledgeArrangementSave,
  arrangementBaseline,
  arrangementDraftKey,
  clearArrangementDraft,
  clearSongArrangementDraft,
  readArrangementDraft,
  sameArrangementContent,
  writeArrangementDraft,
} from "./arrangement-draft";
import { demoSong } from "./mock-song-data";

describe("arrangement draft recovery", () => {
  const key = arrangementDraftKey(demoSong);
  const legacyKey = `lydian-gravity.arrangement.v1.${demoSong.userId}.${demoSong.id}`;
  const legacyBase = JSON.stringify([
    demoSong.updatedAt,
    demoSong.sections.map((section) => ({ ...section, theory: undefined })),
  ]);
  const edited = demoSong.sections.map((section) => ({
    ...section,
    totalBeats: 32,
  }));
  let entries: Map<string, string>;

  beforeEach(() => {
    entries = new Map();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => entries.get(key) ?? null,
        setItem: (key: string, value: string) => entries.set(key, value),
        removeItem: (key: string) => entries.delete(key),
      },
    });
  });

  afterEach(() => {
    clearSongArrangementDraft(demoSong);
    vi.unstubAllGlobals();
  });

  it("recovers edits after reload and keeps accounts and songs separate", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    const stored = entries.get(key)!;
    clearArrangementDraft(key);
    entries.set(key, stored); // A new document sees only session storage.
    const draft = readArrangementDraft(demoSong);
    expect(draft?.conflict).toBe(false);
    expect(draft?.sections[0].totalBeats).toBe(32);
    expect(draft?.sections[0].chords).toEqual(edited[0].chords);
    expect(readArrangementDraft({ ...demoSong, userId: 2 })).toBeNull();
    expect(readArrangementDraft({ ...demoSong, id: "2" })).toBeNull();
    clearArrangementDraft(key);
    expect(readArrangementDraft(demoSong)).toBeNull();
  });

  it("detects server edits even when two saves share the same timestamp", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    const serverSections = demoSong.sections.map((section) => ({
      ...section,
      totalBeats: 24,
    }));
    const recovered = readArrangementDraft({
      ...demoSong,
      sections: serverSections,
    });
    expect(recovered?.conflict).toBe(true);
    expect(recovered?.sections[0].totalBeats).toBe(32);
  });

  it("loads current and older scoped drafts after a metadata-only rename", () => {
    const renamed = { ...demoSong, title: "Renamed", updatedAt: "later" };
    for (const base of [legacyBase, arrangementBaseline(demoSong)]) {
      entries.set(key, JSON.stringify({ base, sections: edited }));
      const draft = readArrangementDraft(renamed);
      expect(draft?.conflict).toBe(false);
      expect(draft?.sections[0].totalBeats).toBe(32);
      expect(JSON.parse(entries.get(key)!).base).toBe(
        arrangementBaseline(renamed),
      );
    }
  });

  it("isolates a new song using the same database ID", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    const replacement = { ...demoSong, createdAt: "2026-11-11T12:00:00Z" };
    expect(arrangementDraftKey(replacement)).not.toBe(key);
    expect(readArrangementDraft(replacement)).toBeNull();
    expect(readArrangementDraft(demoSong)?.sections[0].totalBeats).toBe(32);
  });

  it("migrates legacy drafts only when the saved revision matches exactly", () => {
    writeArrangementDraft(legacyKey, legacyBase, edited);
    const changed = { ...demoSong, updatedAt: "later" };
    expect(readArrangementDraft(changed)).toBeNull();
    expect(entries.has(key)).toBe(false);

    expect(readArrangementDraft(demoSong)?.sections[0].totalBeats).toBe(32);
    expect(entries.has(legacyKey)).toBe(false);
    expect(entries.has(key)).toBe(true);
  });

  it("deleting a song clears both generations of its draft", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    writeArrangementDraft(legacyKey, legacyBase, edited);
    entries.set("other", "keep");
    clearSongArrangementDraft(demoSong);
    expect([...entries.keys()]).toEqual(["other"]);
    expect(readArrangementDraft(demoSong)).toBeNull();
  });

  it("can discard a legacy recovery when the migration cannot be persisted", () => {
    entries.set(
      legacyKey,
      JSON.stringify({ base: legacyBase, sections: edited }),
    );
    vi.spyOn(window.sessionStorage, "setItem").mockImplementation(() => {
      throw new Error("quota exceeded");
    });
    expect(readArrangementDraft(demoSong)?.sections[0].totalBeats).toBe(32);
    expect(entries.has(legacyKey)).toBe(true);
    expect(entries.has(key)).toBe(false);
    clearSongArrangementDraft(demoSong);
    expect(readArrangementDraft(demoSong)).toBeNull();
    expect(entries.has(legacyKey)).toBe(false);
  });

  it("drops a recovered arrangement that matches the saved content", () => {
    const reassigned = demoSong.sections.map((section) => ({
      ...section,
      id: section.id + 1,
      theory: { ...section.theory, melodyPrompt: "other cue" },
    }));
    expect(sameArrangementContent(reassigned, demoSong.sections)).toBe(true);
    expect(sameArrangementContent(edited, demoSong.sections)).toBe(false);
    writeArrangementDraft(key, arrangementBaseline(demoSong), reassigned);
    expect(readArrangementDraft(demoSong)).toBeNull();
    expect(entries.has(key)).toBe(false);
  });

  it("preserves a revert to the pre-save content while a different snapshot is saving", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    writeArrangementDraft(
      key,
      arrangementBaseline(demoSong),
      demoSong.sections,
    );
    const saved = { ...demoSong, updatedAt: "later", sections: edited };
    acknowledgeArrangementSave(demoSong, edited, saved);
    const draft = readArrangementDraft(saved);
    expect(draft?.conflict).toBe(false);
    expect(sameArrangementContent(draft!.sections, demoSong.sections)).toBe(
      true,
    );
  });

  it("clears a submitted draft if its save returns after the editor unmounts", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    const saved = { ...demoSong, updatedAt: "later", sections: edited };
    acknowledgeArrangementSave(demoSong, edited, saved);
    expect(readArrangementDraft(saved)).toBeNull();
  });

  it("recognizes a committed save even if a reload interrupted its acknowledgement", () => {
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    const reassigned = edited.map((section) => ({
      ...section,
      id: section.id + 100,
      chords: section.chords.map((chord) => ({
        ...chord,
        id: chord.id + 100,
        sectionId: section.id + 100,
      })),
    }));
    expect(
      readArrangementDraft({
        ...demoSong,
        updatedAt: "later",
        sections: reassigned,
      }),
    ).toBeNull();
    expect(entries.has(key)).toBe(false);
  });

  it("rebases later edits on the saved revision without reviving a discarded draft", () => {
    const later = edited.map((section) => ({ ...section, totalBeats: 48 }));
    const saved = { ...demoSong, updatedAt: "later", sections: edited };
    writeArrangementDraft(key, arrangementBaseline(demoSong), edited);
    writeArrangementDraft(key, arrangementBaseline(demoSong), later);
    acknowledgeArrangementSave(demoSong, edited, saved);
    expect(readArrangementDraft(saved)?.conflict).toBe(false);
    expect(readArrangementDraft(saved)?.sections[0].totalBeats).toBe(48);
    clearArrangementDraft(key);
    acknowledgeArrangementSave(demoSong, edited, saved);
    expect(readArrangementDraft(saved)).toBeNull();
  });

  it("ignores unreadable and incomplete drafts", () => {
    for (const value of ["{", '{"base":"yesterday","sections":[{}]}']) {
      entries.set(key, value);
      expect(readArrangementDraft(demoSong)).toBeNull();
    }
  });
});
