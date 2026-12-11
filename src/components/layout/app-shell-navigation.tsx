"use client";

import { createContext, useContext } from "react";
import { guardBrowserNavigation } from "./guard-browser-navigation";

export type AppShellNavigationGuard = Readonly<{
  message: string;
  discard?: () => void;
}>;

export type LeavePrompt = Readonly<{ message: string; proceed: () => void }>;

export function createGuardedNavigation(
  showPrompt: (prompt: LeavePrompt | null) => void,
  getWindow: () => Window = () => window,
) {
  let guard: AppShellNavigationGuard | null = null;
  let removeListeners: (() => void) | undefined;
  let pending: LeavePrompt | null = null;

  function dismiss() {
    if (!pending) return;
    pending = null;
    showPrompt(null);
  }

  function requestLeave(proceed: () => void) {
    if (!guard) return;
    const prompt: LeavePrompt = {
      message: guard.message,
      proceed() {
        if (pending !== prompt) return;
        dismiss();
        proceed();
      },
    };
    pending = prompt;
    showPrompt(prompt);
  }

  function setNavigationGuard(next: AppShellNavigationGuard | null) {
    if (guard === next) return;
    removeListeners?.();
    guard = next;
    removeListeners = next
      ? guardBrowserNavigation(getWindow(), requestLeave, dismiss, next.discard)
      : undefined;
  }

  function canLeave(proceed: () => void) {
    if (!guard) return true;
    const { discard } = guard;
    requestLeave(() => {
      discard?.();
      proceed();
    });
    return false;
  }

  return { setNavigationGuard, canLeave, dismiss };
}

type AppShellNavigationContextValue = Readonly<{
  confirmNavigation: (href: string) => boolean;
  setNavigationGuard: (guard: AppShellNavigationGuard | null) => void;
}>;

const fallbackContextValue: AppShellNavigationContextValue = {
  confirmNavigation: () => true,
  setNavigationGuard: () => {},
};

export const AppShellNavigationContext =
  createContext<AppShellNavigationContextValue | null>(null);

export function useAppShellNavigation() {
  return useContext(AppShellNavigationContext) ?? fallbackContextValue;
}
