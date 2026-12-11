"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";

import {
  AppShellNavigationContext,
  createGuardedNavigation,
  type LeavePrompt,
} from "@/components/layout/app-shell-navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { cn } from "@/lib/cn";

type AppShellProps = Readonly<{
  children: ReactNode;
}>;

// The shell only renders for authenticated users, so the logo stays inside
// the app instead of dropping them on the public landing page, which reads
// as an accidental sign-out.
const logoHref = "/library";

const navigationItems = [
  { href: "/library", label: "Library" },
  { href: "/songs/new", label: "New sketch" },
];

function isActivePath(pathname: string, href: string) {
  const normalizedPathname =
    pathname !== "/" && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  const normalizedHref =
    href !== "/" && href.endsWith("/") ? href.slice(0, -1) : href;

  return (
    normalizedPathname === normalizedHref ||
    normalizedPathname.startsWith(`${normalizedHref}/`)
  );
}

function normalizePath(href: string) {
  const hrefWithoutHash = href.split("#")[0] ?? href;
  const hrefWithoutQuery = hrefWithoutHash.split("?")[0] ?? hrefWithoutHash;

  if (hrefWithoutQuery === "") {
    return "/";
  }

  return hrefWithoutQuery !== "/" && hrefWithoutQuery.endsWith("/")
    ? hrefWithoutQuery.slice(0, -1)
    : hrefWithoutQuery;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useAuth();
  const [pendingLeave, setPendingLeave] = useState<LeavePrompt | null>(null);
  const [navigation] = useState(() => createGuardedNavigation(setPendingLeave));

  // Keyed off the account, not the deployment: a demo build still lets people
  // sign in normally, and a registered account should see its own address.
  // Demo accounts have a generated address that reads as noise in the header.
  const isDemoUser = user?.is_demo ?? false;
  const accountLabel = isDemoUser ? "Demo visitor" : (user?.email ?? null);
  const logoutLabel = isDemoUser ? "Exit demo" : "Sign out";

  function confirmNavigation(href: string) {
    return (
      normalizePath(href) === normalizePath(pathname) ||
      navigation.canLeave(() => router.push(href))
    );
  }

  function handleLogout() {
    const leave = () => {
      logout();
      router.replace("/login");
    };

    if (navigation.canLeave(leave)) leave();
  }

  useEffect(() => () => navigation.setNavigationGuard(null), [navigation]);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });

    const animationFrameId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    });

    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [pathname]);

  return (
    <AppShellNavigationContext.Provider
      value={{
        confirmNavigation,
        setNavigationGuard: navigation.setNavigationGuard,
      }}
    >
      <ConfirmDialog
        open={pendingLeave !== null}
        destructive
        title="Discard unsaved changes?"
        message={pendingLeave?.message ?? ""}
        confirmLabel="Leave"
        cancelLabel="Stay"
        onConfirm={() => pendingLeave?.proceed()}
        onCancel={navigation.dismiss}
      />

      <div className="mx-auto min-h-screen w-full max-w-[96rem] sm:px-6 sm:py-4 lg:px-8 xl:px-10">
        <div className="min-h-screen bg-surface sm:min-h-[calc(100vh-2rem)] sm:rounded-[2rem] sm:border sm:border-highlight">
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-highlight px-4 py-4 sm:px-6 md:grid-cols-[auto_1fr_auto] md:gap-6 lg:px-10 xl:px-12">
            <div>
              <Link
                href={logoHref}
                onNavigate={(event) => {
                  if (!confirmNavigation(logoHref)) {
                    event.preventDefault();
                  }
                }}
                className="rounded text-lg font-semibold tracking-tight underline-offset-4 focus:outline-none focus:ring-4 focus:ring-accent/20 focus-visible:underline"
              >
                Lydian Gravity
              </Link>
              <p className="truncate text-sm text-muted md:hidden">
                {accountLabel}
              </p>
            </div>

            <nav className="col-span-2 row-start-2 flex flex-wrap gap-2 md:col-span-1 md:row-auto">
              {navigationItems.map(({ href, label }) => {
                const active = isActivePath(pathname, href);

                return (
                  <Link
                    key={href}
                    href={href}
                    scroll={false}
                    aria-current={active ? "page" : undefined}
                    onNavigate={(event) => {
                      if (!confirmNavigation(href)) {
                        event.preventDefault();
                      }
                    }}
                    className={cn(
                      "rounded-full border px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-accent/20",
                      active
                        ? "border-accent/40 bg-accent-soft text-foreground"
                        : "border-transparent text-muted hover:bg-background hover:text-foreground",
                    )}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-3">
              <span className="hidden max-w-44 truncate text-sm text-muted md:block">
                {accountLabel}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-highlight px-4 py-2 text-sm font-semibold text-muted transition hover:border-accent/30 hover:text-foreground focus:outline-none focus:ring-4 focus:ring-accent/20"
              >
                {logoutLabel}
              </button>
            </div>
          </header>

          <main className="px-4 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8 xl:px-12">
            {children}
          </main>
        </div>
      </div>
    </AppShellNavigationContext.Provider>
  );
}
