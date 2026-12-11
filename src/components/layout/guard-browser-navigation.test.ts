import { describe, expect, it, vi } from "vitest";

import { createGuardedNavigation, type LeavePrompt } from "./app-shell-navigation";
import { guardBrowserNavigation } from "./guard-browser-navigation";

function traversal(cancelable: boolean, info?: unknown) {
  return Object.assign(new Event("navigate", { cancelable }), {
    navigationType: "traverse",
    destination: {
      sameDocument: true,
      url: "https://app.test/library",
      key: "library-entry",
    },
    info,
  });
}

function fakeBrowser() {
  const navigation = Object.assign(new EventTarget(), {
    traverseTo: vi.fn((_key: string, options: { info: symbol }) => {
      navigation.dispatchEvent(traversal(true, options.info));
      return { committed: Promise.resolve(), finished: Promise.resolve() };
    }),
  });
  const browser = Object.assign(new EventTarget(), {
    location: new URL("https://app.test/songs/1"),
    navigation,
  });
  return { navigation, browser: browser as unknown as Window };
}

function fixture() {
  const { navigation, browser } = fakeBrowser();
  const requestLeave = vi.fn<(proceed: () => void) => void>();
  const dismiss = vi.fn();
  const discard = vi.fn();
  const cleanup = guardBrowserNavigation(
    browser,
    requestLeave,
    dismiss,
    discard,
  );
  return { navigation, requestLeave, dismiss, discard, cleanup };
}

describe("dirty editor browser navigation", () => {
  it("waits for confirmation and replays the selected history entry exactly once", () => {
    const { navigation, requestLeave, discard } = fixture();
    expect(navigation.dispatchEvent(traversal(true))).toBe(false);
    expect(discard).not.toHaveBeenCalled();
    expect(navigation.traverseTo).not.toHaveBeenCalled();
    requestLeave.mock.calls[0][0]();
    expect(navigation.traverseTo).toHaveBeenCalledWith("library-entry", {
      info: expect.any(Symbol),
    });
    expect(discard).toHaveBeenCalledTimes(1);
    expect(requestLeave).toHaveBeenCalledTimes(1);
  });

  it("keeps the draft if traversal cannot be canceled and removes the guard when clean", () => {
    const { navigation, requestLeave, dismiss, discard, cleanup } = fixture();
    expect(navigation.dispatchEvent(traversal(false))).toBe(true);
    expect(dismiss).toHaveBeenCalledOnce();
    expect(discard).not.toHaveBeenCalled();
    cleanup();
    expect(navigation.dispatchEvent(traversal(true))).toBe(true);
    expect(requestLeave).not.toHaveBeenCalled();
  });

  it("dismisses a pending Back on cleanup and invalidates its replay", () => {
    const { navigation, requestLeave, dismiss, discard, cleanup } = fixture();
    navigation.dispatchEvent(traversal(true));
    const proceed = requestLeave.mock.calls[0][0];
    cleanup();
    expect(dismiss).toHaveBeenCalledOnce();
    proceed();
    expect(navigation.traverseTo).not.toHaveBeenCalled();
    expect(discard).not.toHaveBeenCalled();
  });
});

describe("app shell leave prompts", () => {
  it.each(["remove", "replace"])("invalidates pending shell actions on guard %s", (change) => {
    const { browser } = fakeBrowser();
    const show = vi.fn<(prompt: LeavePrompt | null) => void>();
    const navigation = createGuardedNavigation(show, () => browser);
    const first = { message: "Discard first draft?", discard: vi.fn() };
    const second = { message: "Discard second draft?", discard: vi.fn() };
    const followLink = vi.fn();
    const logout = vi.fn();
    navigation.setNavigationGuard(first);
    expect(navigation.canLeave(followLink)).toBe(false);
    const linkPrompt = show.mock.lastCall![0]!;
    navigation.canLeave(logout);
    const logoutPrompt = show.mock.lastCall![0]!;

    navigation.setNavigationGuard(change === "remove" ? null : second);
    expect(show).toHaveBeenLastCalledWith(null);
    linkPrompt.proceed();
    logoutPrompt.proceed();
    expect(first.discard).not.toHaveBeenCalled();
    expect(followLink).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();

    expect(navigation.canLeave(followLink)).toBe(change === "remove");
    if (change === "replace") {
      const prompt = show.mock.lastCall![0]!;
      expect(prompt.message).toBe(second.message);
      prompt.proceed();
      prompt.proceed();
      expect(second.discard).toHaveBeenCalledOnce();
      expect(followLink).toHaveBeenCalledOnce();
    }
  });
});
