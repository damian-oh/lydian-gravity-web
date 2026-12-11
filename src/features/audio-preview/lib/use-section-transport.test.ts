import { describe, expect, it } from "vitest";

import { getPianoVoices } from "./piano-voices";
import { getPlaybackOffsetBeats } from "./use-section-transport";

describe("playback windows", () => {
  it("restores the elapsed beats only on a seek or resume", () => {
    expect(getPlaybackOffsetBeats(1, 2.5, 2.5, true)).toBe(1.5);
    expect(getPlaybackOffsetBeats(1, 2.5, 2.6, false)).toBeNull();
  });

  it("plays an onset at the seek target exactly once", () => {
    expect(getPlaybackOffsetBeats(2, 2, 2, true)).toBeNull();
    expect(getPlaybackOffsetBeats(2, 2, 2.1, false)).toBe(0);
    expect(getPlaybackOffsetBeats(2, 2.1, 2.2, false)).toBeNull();
    expect(getPlaybackOffsetBeats(4, 3.9, 4, false)).toBeNull();
  });
});

describe("piano envelope at the playhead", () => {
  const pitch = [440];
  const duration = 2;
  const peak = 0.52;

  it("continues a partially played linear attack", () => {
    const [{ envelope }] = getPianoVoices(pitch, duration, peak, 0.005);
    expect(envelope[0]).toEqual({
      method: "setValueAtTime",
      seconds: 0,
      gain: (0.0001 + peak) / 2,
    });
    expect(envelope[1]).toEqual({
      method: "linearRampToValueAtTime",
      seconds: 0.005,
      gain: peak,
    });
    expect(envelope[2].seconds).toBeCloseTo(0.995);
    expect(envelope[3].seconds).toBeCloseTo(1.995);
  });

  it("continues the first exponential decay at its interpolated level", () => {
    const [{ envelope }] = getPianoVoices(pitch, duration, peak, 0.505);
    expect(envelope).toHaveLength(3);
    expect(envelope[0].gain).toBeCloseTo(Math.sqrt(peak * peak * 0.3), 10);
    expect(envelope.slice(1)).toEqual([
      {
        method: "exponentialRampToValueAtTime",
        seconds: 0.495,
        gain: peak * 0.3,
      },
      { method: "exponentialRampToValueAtTime", seconds: 1.495, gain: 0.0001 },
    ]);
  });

  it("continues the release through the original end", () => {
    const [{ envelope }] = getPianoVoices(pitch, duration, peak, 1.5);
    expect(envelope).toHaveLength(2);
    expect(envelope[0].gain).toBeCloseTo(Math.sqrt(peak * 0.3 * 0.0001), 10);
    expect(envelope[1]).toEqual({
      method: "exponentialRampToValueAtTime",
      seconds: 0.5,
      gain: 0.0001,
    });
    expect(getPianoVoices(pitch, duration, peak, duration)).toEqual([]);
  });

  it.each([
    { elapsed: 0.01, gain: peak },
    { elapsed: 1, gain: peak * 0.3 },
  ])(
    "retains the gain at an exact envelope boundary ($elapsed s)",
    ({ elapsed, gain }) => {
      const [{ envelope }] = getPianoVoices(pitch, duration, peak, elapsed);
      expect(envelope[0].gain).toBeCloseTo(gain, 10);
      expect(envelope.filter((point) => point.seconds === 0)).toHaveLength(1);
    },
  );
});

describe("strummed chords", () => {
  const pitches = [880, 440, 660, 550];
  const duration = 3.68;
  const peak = 0.2;

  it("keeps future string attacks on time while restoring sounding pitches", () => {
    const voices = getPianoVoices(pitches, duration, peak, 0.015);
    expect(voices.map((voice) => voice.frequency)).toEqual([
      440, 550, 660, 880,
    ]);
    const starts = voices.map((voice) => voice.envelope[0]);
    expect(starts[0].seconds).toBe(0);
    expect(starts[0].gain).toBeLessThan(peak);
    expect(starts[1].seconds).toBe(0);
    expect(starts[1].gain).toBeCloseTo(0.0001 + (peak - 0.0001) * 0.3, 10);
    expect(starts[2].seconds).toBeCloseTo(0.009);
    expect(starts[3].seconds).toBeCloseTo(0.021);
    expect(starts[2].gain).toBe(0.0001);
  });

  it("restores a late chord without another strum or full attack", () => {
    const voices = getPianoVoices(pitches, duration, peak, 3.5);
    expect(voices).toHaveLength(4);
    for (const [i, { envelope }] of voices.entries()) {
      expect(envelope).toHaveLength(2);
      expect(envelope[0].seconds).toBe(0);
      expect(envelope[0].gain).toBeGreaterThan(0.0001);
      expect(envelope[0].gain).toBeLessThan(0.0003);
      expect(envelope[1].seconds).toBeCloseTo(0.18 + i * 0.012);
    }
  });

  it("restores just the final pitch after the earlier strum voices have ended", () => {
    const voices = getPianoVoices(pitches, duration, peak, 3.71);
    expect(voices.map((voice) => voice.frequency)).toEqual([880]);
    expect(voices[0].envelope.at(-1)?.seconds).toBeCloseTo(0.006);
    expect(getPianoVoices(pitches, duration, peak, 3.716)).toEqual([]);
  });

  it("caps the original strum spread at 50 ms for dense voicings", () => {
    const voices = getPianoVoices([1, 2, 3, 4, 5, 6, 7], 2, peak, 0);
    expect(voices[0].envelope[0].seconds).toBe(0);
    expect(voices.at(-1)?.envelope[0].seconds).toBe(0.05);
  });
});
