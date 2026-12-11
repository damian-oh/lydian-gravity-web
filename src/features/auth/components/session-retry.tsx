"use client";

import { useAuth } from "@/features/auth/providers/auth-provider";

export function SessionRetry() {
  const { refreshCurrentUser, status } = useAuth();
  if (status !== "restore-error") return null;

  return (
    <div className="space-y-3">
      <p role="alert" className="text-sm">
        We couldn’t check your session. Try again to reopen your workspace.
      </p>
      <button
        type="button"
        onClick={() => void refreshCurrentUser()}
        className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-slate-950 focus-visible:outline-2"
      >
        Retry
      </button>
    </div>
  );
}
