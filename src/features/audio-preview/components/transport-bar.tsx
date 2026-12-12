"use client";

import {
  playbackWaveforms,
  type PlaybackWaveform,
  type TransportActions,
  type TransportState,
} from "@/features/audio-preview/lib/use-section-transport";
import { cn } from "@/lib/cn";

type TransportBarProps = Readonly<{
  sectionLabel: string;
  tempoBpm: number;
  timeSignature: string;
  transport: TransportState;
  actions: Pick<
    TransportActions,
    | "pause"
    | "play"
    | "seek"
    | "setMasterLevel"
    | "setWaveform"
    | "stop"
    | "toggleLoop"
    | "toggleMetronome"
  >;
}>;

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M8 5.5v13a1 1 0 0 0 1.53.85l10.5-6.5a1 1 0 0 0 0-1.7l-10.5-6.5A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M7 5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H7Zm8 0a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2Z" />
    </svg>
  );
}

function StopIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </svg>
  );
}

function formatStatusLabel(status: TransportState["status"]) {
  switch (status) {
    case "playing":
      return "Playing";
    case "paused":
      return "Paused";
    default:
      return "Stopped";
  }
}

function formatWaveformLabel(waveform: PlaybackWaveform) {
  switch (waveform) {
    case "sawtooth":
      return "Saw";
    default:
      return waveform.charAt(0).toUpperCase() + waveform.slice(1);
  }
}

function formatBeatValue(value: number) {
  const roundedValue = Math.round(value * 100) / 100;

  return Number.isInteger(roundedValue)
    ? String(roundedValue)
    : roundedValue.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function getDisplayBarAndBeat(
  currentBeat: number,
  totalBeats: number,
  beatsPerBar: number,
) {
  const safeBeat = Math.min(
    Math.max(0, currentBeat),
    Math.max(0, totalBeats - 0.001),
  );
  const bar = Math.floor(safeBeat / beatsPerBar) + 1;
  const beatInBar = safeBeat - (bar - 1) * beatsPerBar + 1;

  return {
    bar,
    beatInBar: formatBeatValue(beatInBar),
  };
}

export function TransportBar({
  sectionLabel,
  tempoBpm,
  timeSignature,
  transport,
  actions,
}: TransportBarProps) {
  const playButtonLabel = transport.status === "playing" ? "Pause" : "Play";
  const displayPosition = getDisplayBarAndBeat(
    transport.currentBeat,
    transport.totalBeats,
    transport.beatsPerBar,
  );

  return (
    <section className="overflow-hidden rounded-[1.75rem] border border-highlight bg-surface">
      <div className="border-b border-highlight px-[min(1.25rem,20px)] py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Playback
            </h2>
            <span className="rounded-full border border-highlight bg-background px-3 py-1 text-xs font-semibold text-muted">
              {sectionLabel}
            </span>
            <span className="min-w-16 text-sm text-muted">
              {formatStatusLabel(transport.status)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={
                transport.status === "playing" ? actions.pause : actions.play
              }
              aria-label={playButtonLabel}
              className="rounded-full border border-accent/35 bg-accent-soft p-2.5 text-foreground transition hover:brightness-95 focus:outline-none focus:ring-4 focus:ring-accent/15"
            >
              {transport.status === "playing" ? (
                <PauseIcon className="h-4 w-4" />
              ) : (
                <PlayIcon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={actions.stop}
              aria-label="Stop"
              className="rounded-full border border-highlight bg-background p-2.5 text-muted transition hover:border-accent/30 hover:text-foreground focus:outline-none focus:ring-4 focus:ring-accent/15"
            >
              <StopIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={actions.toggleLoop}
              aria-pressed={transport.loopEnabled}
              className={cn(
                "rounded-full border px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-accent/15",
                transport.loopEnabled
                  ? "border-accent/35 bg-accent-soft text-foreground"
                  : "border-highlight bg-background text-muted hover:border-accent/30 hover:text-foreground",
              )}
            >
              Loop
            </button>
            <button
              type="button"
              onClick={actions.toggleMetronome}
              aria-pressed={transport.metronomeEnabled}
              className={cn(
                "rounded-full border px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-accent/15",
                transport.metronomeEnabled
                  ? "border-accent/35 bg-accent-soft text-foreground"
                  : "border-highlight bg-background text-muted hover:border-accent/30 hover:text-foreground",
              )}
            >
              Metronome
            </button>
          </div>
        </div>
      </div>

      <div className="@container space-y-4 px-[min(1.25rem,20px)] py-5 tabular-nums sm:px-6">
        <div className="grid grid-cols-1 gap-3 @min-[15rem]:grid-cols-2 lg:@min-[48rem]:grid-cols-4">
          <div className="rounded-[1.15rem] border border-highlight bg-background px-3 py-3 sm:px-4">
            <p className="text-xs font-semibold text-muted">Position</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              Bar {displayPosition.bar}
              <span className="hidden @min-[24rem]:inline"> • </span>
              <span className="block whitespace-nowrap @min-[24rem]:inline">
                beat {displayPosition.beatInBar}
              </span>
            </p>
          </div>
          <div className="rounded-[1.15rem] border border-highlight bg-background px-3 py-3 sm:px-4">
            <p className="text-xs font-semibold text-muted">Duration</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {transport.barCount} {transport.barCount === 1 ? "bar" : "bars"}
              <span className="hidden @min-[24rem]:inline"> • </span>
              <span className="block @min-[24rem]:inline">
                {transport.totalBeats} beats
              </span>
            </p>
          </div>
          <div className="rounded-[1.15rem] border border-highlight bg-background px-3 py-3 sm:px-4">
            <p className="text-xs font-semibold text-muted">Tempo</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {tempoBpm} BPM • {timeSignature}
            </p>
          </div>
          <div className="rounded-[1.15rem] border border-highlight bg-background px-3 py-3 sm:px-4">
            <p className="text-xs font-semibold text-muted">Progress</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {Math.round(transport.progress * 100)}%
            </p>
          </div>
        </div>

        <div className="rounded-[1.25rem] border border-highlight bg-background p-4 @max-[11rem]:px-2">
          <div className="flex flex-col gap-1 @min-[24rem]:flex-row @min-[24rem]:items-center @min-[24rem]:justify-between @min-[24rem]:gap-3">
            <p className="text-xs font-semibold text-muted">Playhead</p>
            <p className="text-sm font-semibold text-muted @max-[11rem]:min-h-[2lh]">
              Beat{" "}
              {formatBeatValue(
                Math.min(transport.currentBeat + 1, transport.totalBeats),
              )}{" "}
              of {transport.totalBeats}
            </p>
          </div>

          <input
            type="range"
            min={0}
            max={transport.totalBeats}
            step={0.25}
            value={Math.min(transport.currentBeat, transport.totalBeats)}
            onChange={(event) =>
              actions.seek(Number.parseFloat(event.currentTarget.value))
            }
            className="mt-3 h-2 w-full cursor-pointer accent-[var(--accent)]"
            aria-label="Section playhead"
          />
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-[1.25rem] border border-highlight bg-background p-4 @max-[11rem]:px-2">
            <p className="text-xs font-semibold text-muted">Waveform</p>
            <div className="mt-3 grid grid-cols-1 gap-2 @min-[15rem]:grid-cols-2 sm:flex sm:flex-wrap">
              {playbackWaveforms.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => actions.setWaveform(option)}
                  aria-pressed={transport.waveform === option}
                  className={cn(
                    "rounded-full border px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-accent/15",
                    transport.waveform === option
                      ? "border-accent/40 bg-accent-soft text-foreground"
                      : "border-highlight bg-surface text-muted hover:border-accent/25 hover:text-foreground",
                  )}
                >
                  {formatWaveformLabel(option)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[1.25rem] border border-highlight bg-background p-4 @max-[11rem]:px-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-muted">Master level</p>
              <p className="text-sm font-semibold text-muted">
                {Math.round(transport.masterLevel * 100)}%
              </p>
            </div>

            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={transport.masterLevel}
              onChange={(event) =>
                actions.setMasterLevel(
                  Number.parseFloat(event.currentTarget.value),
                )
              }
              className="mt-3 h-2 w-full cursor-pointer accent-[var(--accent)]"
              aria-label="Master level"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
