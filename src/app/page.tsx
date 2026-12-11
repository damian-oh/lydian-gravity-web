import Link from "next/link";

import { DemoCtaLink } from "@/features/auth/components/demo-cta-link";
import { LandingAuthNav } from "@/features/auth/components/landing-auth-nav";
import { isDemoMode } from "@/features/auth/lib/demo-config";

// Stylized stand-in for a product screenshot; swap for real captures once
// they exist in public/screenshots, e.g.:
// <Image src="/screenshots/editor-light.png" ... className="dark:hidden" />
// <Image src="/screenshots/editor-dark.png" ... className="hidden dark:block" />
const mockChords = [
  { name: "Cmaj7", source: "Diatonic", tone: "border-accent/40 bg-accent-soft" },
  { name: "D7", source: "Sec. dom.", tone: "border-sky-500/35 bg-sky-500/12" },
  {
    name: "F♯m7♭5",
    source: "Lydian",
    tone: "border-accent/40 bg-accent-soft",
  },
  {
    name: "Fmaj7",
    source: "Borrowed",
    tone: "border-amber-500/40 bg-amber-500/12",
  },
] as const;

function EditorMockPanel() {
  return (
    <div
      aria-hidden="true"
      className="rounded-[1.75rem] border border-highlight bg-surface p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground">
          Chords · section A
        </p>
        <span className="rounded-full border border-highlight bg-background px-2.5 py-1 text-xs font-medium text-muted">
          92 BPM · 4/4
        </span>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {["Bar 1", "Bar 2", "Bar 3", "Bar 4"].map((bar) => (
          <div key={bar} className="text-center text-xs font-medium text-muted">
            {bar}
          </div>
        ))}
      </div>

      <div className="relative mt-2 overflow-hidden rounded-[1.2rem] border border-highlight bg-background">
        <div className="pointer-events-none absolute inset-0 grid grid-cols-8">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="border-r border-highlight/40" />
          ))}
        </div>
        <div className="absolute inset-y-0 left-[38%] w-0.5 bg-accent" />

        <div className="relative grid grid-cols-4 gap-1.5 p-1.5">
          {mockChords.map((chord) => (
            <div
              key={chord.name}
              className={`rounded-[0.95rem] border px-2 py-3 ${chord.tone}`}
            >
              <p className="text-sm font-semibold text-foreground">
                {chord.name}
              </p>
              <p className="mt-1 text-xs text-muted">{chord.source}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        {[
          { left: "8%", width: "16%", tone: "bg-emerald-500/50" },
          { left: "30%", width: "22%", tone: "bg-sky-500/50" },
          { left: "58%", width: "12%", tone: "bg-amber-500/55" },
          { left: "74%", width: "18%", tone: "bg-rose-500/45" },
        ].map((note) => (
          <div
            key={note.left}
            className="relative h-3.5 overflow-hidden rounded-full bg-background"
          >
            <div
              className={`absolute inset-y-0 rounded-full ${note.tone}`}
              style={{ left: note.left, width: note.width }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col bg-background px-5 py-6 text-foreground sm:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-highlight pb-5">
        <Link
          href="/"
          className="text-sm font-semibold focus:outline-none focus:underline"
        >
          Lydian Gravity
        </Link>

        <LandingAuthNav />
      </header>

      <section className="grid flex-1 items-center gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="max-w-2xl space-y-6">
          <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
            Lydian Gravity
          </h1>
          <p className="text-lg leading-8 text-balance text-muted sm:text-xl">
            A songwriting workspace built on George Russell&apos;s Lydian
            Chromatic Concept.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {isDemoMode ? (
              <DemoCtaLink className="rounded-full bg-accent px-6 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-accent/25">
                Try the live demo
              </DemoCtaLink>
            ) : (
              <Link
                href="/register"
                className="rounded-full bg-accent px-6 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-accent/25"
              >
                Create an account
              </Link>
            )}
            <Link
              href="/login"
              className="rounded-full border border-highlight bg-surface px-6 py-3 text-sm font-semibold transition hover:border-accent/30 focus:outline-none focus:ring-4 focus:ring-accent/20"
            >
              Sign in
            </Link>
          </div>
        </div>

        <div className="hidden lg:block">
          <EditorMockPanel />
        </div>
      </section>
    </main>
  );
}
