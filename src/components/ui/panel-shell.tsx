import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type PanelShellProps = Readonly<{
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}>;

export function PanelShell({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: PanelShellProps) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-[1.75rem] border border-highlight bg-surface",
        className,
      )}
    >
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-highlight px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <h2 className="text-xl font-semibold tracking-tight wrap-anywhere">
              {title}
            </h2>
            {description ? (
              <p className="max-w-2xl text-sm leading-6 text-muted">
                {description}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
      ) : null}

      <div className={cn("px-5 py-5 sm:px-6", bodyClassName)}>{children}</div>
    </section>
  );
}
