import type { ReactNode } from "react";

import { SessionRetry } from "./session-retry";

type AuthCardProps = Readonly<{
  title: string;
  children: ReactNode;
  status?: ReactNode;
  footer?: ReactNode;
}>;

export function AuthCard({ title, children, status, footer }: AuthCardProps) {
  return (
    <section className="w-full max-w-md space-y-6 rounded-[2rem] border border-highlight bg-surface p-6 sm:p-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-muted">Lydian Gravity</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </h1>
      </header>

      <SessionRetry />
      {status}
      {children}
      {footer ? (
        <footer className="border-t border-highlight pt-5">{footer}</footer>
      ) : null}
    </section>
  );
}
