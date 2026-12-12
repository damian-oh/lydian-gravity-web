"use client";

import { useEffect, useState } from "react";

import {
  type ChordCatalog,
  type ChordCatalogItem,
  type ChordCatalogTab,
} from "@/features/song-editor/lib/chord-catalog";
import { type SongChord } from "@/features/song-editor/lib/song-model";
import { cn } from "@/lib/cn";

type ChordPickerProps = Readonly<{
  catalog: ChordCatalog;
  currentChord: SongChord | null;
  defaultTab: ChordCatalogTab;
  slotLabel: string;
  onClose: () => void;
  onSelect: (item: ChordCatalogItem) => void;
}>;

const tabLabels: Readonly<Record<ChordCatalogTab, string>> = {
  diatonic: "Diatonic",
  secondaryDominant: "Secondary dominant",
  modalInterchange: "Modal interchange",
};

function isCurrentChordMatch(
  item: ChordCatalogItem,
  currentChord: SongChord | null,
) {
  if (!currentChord) {
    return false;
  }

  return (
    item.root === currentChord.root &&
    item.quality === currentChord.quality &&
    item.parentMode === currentChord.parentMode
  );
}

export function ChordPicker({
  catalog,
  currentChord,
  defaultTab,
  slotLabel,
  onClose,
  onSelect,
}: ChordPickerProps) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const groups = catalog[activeTab];

  return (
    <div className="w-full rounded-[1.35rem] border border-highlight/80 bg-surface p-4 lg:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-semibold text-foreground">{slotLabel}</h3>

        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-highlight/80 bg-background px-3 py-2 text-xs font-semibold text-muted transition hover:border-accent/30 hover:text-foreground"
        >
          Close
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(tabLabels) as ChordCatalogTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-semibold underline-offset-4 transition focus:outline-none focus:ring-4 focus:ring-accent/15 aria-pressed:underline",
              activeTab === tab
                ? "border-accent/35 bg-accent-soft text-foreground"
                : "border-highlight/80 bg-background text-muted hover:border-accent/25 hover:text-foreground",
            )}
          >
            {tabLabels[tab]}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-4 pr-1 lg:max-h-[42rem] lg:overflow-y-auto">
        {groups.map((group) => (
          <section
            key={group.id}
            className="space-y-4 rounded-[1.2rem] border border-highlight/70 bg-background p-4"
          >
            <h4 className="text-sm font-semibold text-foreground">
              {group.label}
            </h4>

            <div className="grid gap-3 md:grid-cols-2">
              {group.items.map((item) => {
                const isCurrent = isCurrentChordMatch(item, currentChord);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item)}
                    className={cn(
                      "flex h-full w-full flex-col rounded-[1.1rem] border px-4 py-3 text-left transition focus:outline-none focus:ring-4 focus:ring-accent/15",
                      isCurrent
                        ? "border-accent/35 bg-accent-soft"
                        : "border-highlight/80 bg-surface hover:border-accent/25 hover:bg-highlight",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold text-foreground">
                          {item.chordName}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-muted">
                          {item.notes.join(" • ")}
                        </p>
                      </div>

                      {isCurrent ? (
                        <span className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-semibold text-foreground">
                          Current
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.badges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-full border border-highlight/80 bg-background px-3 py-1 text-xs font-semibold text-muted"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
