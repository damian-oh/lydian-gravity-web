type Ramp = "linearRampToValueAtTime" | "exponentialRampToValueAtTime";

export type GainPoint = Readonly<{
  method: Ramp | "setValueAtTime";
  gain: number;
  seconds: number;
}>;

const silentGain = 0.0001;

function getPianoEnvelope(
  onset: number,
  duration: number,
  peak: number,
): GainPoint[] {
  // Times are relative to the current playhead. A negative onset means
  // this pitch of the original strum is already sounding.
  const end = onset + duration;
  if (end <= 0) return [];

  const attack = Math.min(0.01, duration / 4);
  const segments: { method: Ramp; gain: number; seconds: number }[] = [
    { method: "linearRampToValueAtTime", gain: peak, seconds: onset + attack },
    {
      method: "exponentialRampToValueAtTime",
      gain: peak * 0.3,
      seconds: onset + duration / 2,
    },
    { method: "exponentialRampToValueAtTime", gain: silentGain, seconds: end },
  ];
  const index = segments.findIndex((point) => point.seconds > 0);
  const next = segments[index];
  const previous = segments[index - 1] ?? { gain: silentGain, seconds: onset };
  const seconds = Math.max(0, previous.seconds);
  const progress =
    (seconds - previous.seconds) / (next.seconds - previous.seconds);
  const gain =
    next.method === "linearRampToValueAtTime"
      ? previous.gain + (next.gain - previous.gain) * progress
      : previous.gain * (next.gain / previous.gain) ** progress;
  return [
    { method: "setValueAtTime", gain, seconds },
    ...segments.slice(index),
  ];
}

export function getPianoVoices(
  frequencies: readonly number[],
  durationSeconds: number,
  peakGain: number,
  elapsedSeconds: number,
) {
  // Strum low to high over at most 50 ms. Each voice keeps its original
  // onset and end even if the playhead enters partway through the strum.
  const strumStep = Math.min(0.012, 0.05 / Math.max(1, frequencies.length - 1));
  const ascending = [...frequencies].sort((left, right) => left - right);
  return ascending.flatMap((frequency, index) => {
    const onset = index * strumStep - elapsedSeconds;
    const envelope = getPianoEnvelope(onset, durationSeconds, peakGain);
    return envelope.length ? [{ frequency, envelope }] : [];
  });
}
