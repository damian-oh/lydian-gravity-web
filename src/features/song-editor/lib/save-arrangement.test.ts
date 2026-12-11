import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-client";
import {
  arrangementBaseline,
  arrangementDraftKey,
  beginArrangementSave,
  clearSongArrangementDraft,
  getPendingArrangementSave,
  readArrangementDraft,
  writeArrangementDraft,
} from "./arrangement-draft";
import { demoSong } from "./mock-song-data";
import { saveArrangement } from "./save-arrangement";
import { getSong, saveSongArrangement } from "./song-api";
import type { SongSectionModel, SongSketchModel } from "./song-model";

vi.mock("./song-api", () => ({
  getSong: vi.fn(),
  saveSongArrangement: vi.fn(),
}));

const get = vi.mocked(getSong);
const put = vi.mocked(saveSongArrangement);
const active = () => true;
const original = demoSong;
const submitted = demoSong.sections.map((section) => ({
  ...section,
  totalBeats: 32,
}));
const retryEdits = submitted.map((section) => ({ ...section, totalBeats: 48 }));
const laterEdits = submitted.map((section) => ({ ...section, totalBeats: 64 }));
const committed = { ...original, sections: submitted };

function edit(sections: readonly SongSectionModel[]) {
  writeArrangementDraft(
    arrangementDraftKey(original),
    arrangementBaseline(original),
    sections,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function unavailable() {
  return new ApiError(0, "Connection lost.", null);
}

describe("saving and verifying arrangements", () => {
  beforeEach(() => {
    const entries = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => entries.get(key) ?? null,
        setItem: (key: string, value: string) => entries.set(key, value),
        removeItem: (key: string) => entries.delete(key),
      },
    });
  });
  afterEach(() => {
    clearSongArrangementDraft(original);
    vi.resetAllMocks();
    vi.unstubAllGlobals();
  });

  it("verifies a committed PUT with a lost response and keeps a later revert", async () => {
    put.mockImplementationOnce(async () => {
      edit(original.sections);
      throw unavailable();
    });
    get.mockResolvedValueOnce(committed);

    const result = await saveArrangement("token", original, submitted, active);

    expect(put).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledOnce();
    expect(result?.song).toEqual(committed);
    expect(result?.draft?.pending).toBeNull();
    expect(result?.draft?.conflict).toBe(false);
    expect(result?.draft?.sections[0].totalBeats).toBe(
      original.sections[0].totalBeats,
    );
  });

  it("retains an unverifiable PUT and detects a conflict on retry before sending another PUT", async () => {
    put.mockRejectedValueOnce(unavailable());
    get.mockRejectedValueOnce(unavailable());
    const first = await saveArrangement("token", original, submitted, active);
    expect(first?.error).toBeTruthy();
    expect(getPendingArrangementSave(original)).not.toBeNull();

    const external = { ...original, sections: laterEdits };
    get.mockResolvedValueOnce(external);
    const retry = await saveArrangement("token", original, submitted, active);

    expect(get).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenCalledOnce();
    expect(retry?.song).toEqual(external);
    expect(retry?.draft?.conflict).toBe(true);
    expect(retry?.draft?.sections[0].totalBeats).toBe(32);
  });

  it("finishes an uncertain save on retry without repeating a PUT that already committed", async () => {
    put.mockRejectedValueOnce(unavailable());
    get.mockRejectedValueOnce(unavailable()).mockResolvedValueOnce(committed);

    await saveArrangement("token", original, submitted, active);
    const retry = await saveArrangement("token", original, submitted, active);

    expect(get).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenCalledOnce();
    expect(retry?.song).toEqual(committed);
    expect(retry?.draft).toBeNull();
    expect(retry?.error).toBeUndefined();
  });

  it("keeps the earlier uncertain operation when a subsequent PUT is definitively rejected", async () => {
    const priorId = beginArrangementSave(original, submitted);
    edit(retryEdits);
    get.mockResolvedValueOnce(original);
    put.mockRejectedValueOnce(new ApiError(422, "Invalid arrangement.", null));

    const result = await saveArrangement("token", original, retryEdits, active);

    expect(get).toHaveBeenCalledOnce();
    expect(put).toHaveBeenCalledWith("token", original.id, retryEdits);
    expect(result?.error).toBeTruthy();
    expect(getPendingArrangementSave(original)?.id).toBe(priorId);
    expect(readArrangementDraft(original)?.sections[0].totalBeats).toBe(48);
  });

  it("leaves a discarded draft cleared when its verification GET returns", async () => {
    const checking = deferred<void>();
    const response = deferred<SongSketchModel>();
    put.mockRejectedValueOnce(unavailable());
    get.mockImplementationOnce(() => {
      checking.resolve();
      return response.promise;
    });

    const saving = saveArrangement("token", original, submitted, active);
    await checking.promise;
    clearSongArrangementDraft(original);
    response.resolve(committed);

    expect(await saving).toBeNull();
    expect(readArrangementDraft(committed)).toBeNull();
    expect(put).toHaveBeenCalledOnce();
  });

  it("leaves verification to the next editor if the request fails after departure", async () => {
    let mounted = true;
    put.mockImplementationOnce(async () => {
      mounted = false;
      throw unavailable();
    });

    const result = await saveArrangement("token", original, submitted, () => mounted);

    expect(result).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(getPendingArrangementSave(original)).not.toBeNull();
  });

  it("keeps edits made during retry preflight while sending the snapshot the user chose to save", async () => {
    const checking = deferred<void>();
    const response = deferred<SongSketchModel>();
    beginArrangementSave(original, submitted);
    edit(retryEdits);
    get.mockImplementationOnce(() => {
      checking.resolve();
      return response.promise;
    });
    put.mockResolvedValueOnce({ ...original, sections: retryEdits });

    const saving = saveArrangement("token", original, retryEdits, active);
    await checking.promise;
    edit(laterEdits);
    response.resolve(original);
    const result = await saving;

    expect(put).toHaveBeenCalledWith("token", original.id, retryEdits);
    expect(result?.draft?.pending).toBeNull();
    expect(result?.draft?.sections[0].totalBeats).toBe(64);
  });
});
