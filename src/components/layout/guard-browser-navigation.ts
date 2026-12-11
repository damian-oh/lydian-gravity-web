type TraverseEvent = Event & {
  navigationType: string;
  destination: { sameDocument: boolean; key: string; url: string };
  info?: unknown;
};

type BrowserNavigation = EventTarget & {
  traverseTo: (
    key: string,
    options: { info: symbol },
  ) => {
    committed: Promise<unknown>;
    finished: Promise<unknown>;
  };
};

export function guardBrowserNavigation(
  browser: Window & { navigation?: BrowserNavigation },
  requestLeave: (proceed: () => void) => void,
  dismissLeave: () => void,
  discard?: () => void,
) {
  const navigation = browser.navigation;
  const confirmed = Symbol("confirmed traversal");
  let active = true;

  function beforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = "";
  }

  function navigate(event: Event) {
    const { navigationType, destination, info } = event as TraverseEvent;
    if (navigationType !== "traverse" || !destination.sameDocument) return;
    if (new URL(destination.url).pathname === browser.location.pathname) return;

    if (info === confirmed) {
      discard?.();
      return;
    }
    if (!event.cancelable || !navigation) {
      // Some traversals cannot be blocked. The draft remains available on return.
      dismissLeave();
      return;
    }

    event.preventDefault();
    requestLeave(() => {
      if (!active) return;
      // Replay this exact history entry, including its direction and distance.
      // Another navigation can supersede this request before either promise settles.
      const result = navigation.traverseTo(destination.key, {
        info: confirmed,
      });
      void result.committed.catch(() => {});
      void result.finished.catch(() => {});
    });
  }

  browser.addEventListener("beforeunload", beforeUnload);
  navigation?.addEventListener("navigate", navigate);
  return () => {
    if (!active) return;
    active = false;
    browser.removeEventListener("beforeunload", beforeUnload);
    navigation?.removeEventListener("navigate", navigate);
    dismissLeave();
  };
}
