import Link from "next/link";

import { PanelShell } from "@/components/ui/panel-shell";

export default function SongNotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <PanelShell
        title="Song not found"
        className="w-full max-w-xl"
        bodyClassName="space-y-4"
      >
        <div className="flex flex-wrap gap-3">
          <Link
            href="/songs/new"
            scroll={false}
            className="rounded-full border border-highlight bg-surface px-5 py-3 text-sm font-semibold text-muted transition hover:border-accent/30 hover:text-foreground focus:outline-none focus:ring-4 focus:ring-accent/20"
          >
            Create sketch
          </Link>
          <Link
            href="/library"
            scroll={false}
            className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-accent/25"
          >
            Library
          </Link>
        </div>
      </PanelShell>
    </div>
  );
}
