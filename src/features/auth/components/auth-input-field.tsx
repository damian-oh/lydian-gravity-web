import { useId, type ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/cn";

type AuthInputFieldProps = Omit<
  ComponentPropsWithoutRef<"input">,
  "className"
> &
  Readonly<{
    label: string;
    hint?: string;
    error?: string;
  }>;

export function AuthInputField({
  label,
  hint,
  error,
  id,
  "aria-describedby": ariaDescribedBy,
  ...inputProps
}: AuthInputFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [ariaDescribedBy, hintId, errorId]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label htmlFor={inputId} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {hint ? (
          <span id={hintId} className="text-xs text-muted">
            {hint}
          </span>
        ) : null}
      </div>

      <input
        {...inputProps}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
        className={cn(
          "w-full rounded-2xl border bg-background px-4 py-3 text-base text-foreground outline-none transition placeholder:text-muted focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60",
          error
            ? "border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/15"
            : "border-highlight focus:border-accent focus:ring-accent/15",
        )}
      />

      {error ? (
        <p id={errorId} className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
