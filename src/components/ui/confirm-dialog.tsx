"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

type ConfirmDialogProps = Readonly<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}>;

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      // React owns the open state. A queued close event from the previous
      // prompt can arrive after a new navigation has opened this dialog.
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-[1.75rem] border border-highlight bg-surface p-6 text-foreground shadow-lg backdrop:bg-slate-950/45"
    >
      <h2 className="text-lg font-semibold tracking-tight wrap-anywhere">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted">{message}</p>

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-highlight bg-surface px-4 py-2.5 text-sm font-semibold text-muted transition hover:bg-accent-soft focus:outline-none focus:ring-4 focus:ring-accent/20"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={cn(
            "rounded-full px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-4",
            destructive
              ? "border border-rose-500/25 bg-rose-500/10 text-rose-950 hover:brightness-95 focus:ring-rose-500/20 dark:text-rose-100"
              : "bg-accent text-slate-950 hover:brightness-105 focus:ring-accent/25",
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
