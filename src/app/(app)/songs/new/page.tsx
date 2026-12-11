import type { Metadata } from "next";

import { SongSetupForm } from "@/features/song-editor/components/song-setup-form";

export const metadata: Metadata = {
  title: "New sketch | Lydian Gravity",
  description:
    "Create a song sketch with title, tonal center, mode, tempo, and notes.",
};

export default function NewSongPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        New sketch
      </h1>
      <SongSetupForm />
    </div>
  );
}
