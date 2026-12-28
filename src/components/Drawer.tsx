"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-lg",
  children,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-[#1E1B18]/38 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`drawer-panel flex h-full w-full flex-col border-l border-[var(--line)] bg-[var(--surface)]/97 text-[var(--ink)] shadow-2xl ${maxWidthClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-5 sm:px-7">
          <div>
            {subtitle ? (
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--ink-muted)]">
                {subtitle}
              </p>
            ) : null}
            <h2 className="font-display mt-0.5 text-3xl font-medium leading-none tracking-tight text-[var(--ink)]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-alt)]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="safe-pb flex-1 overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
          {children}
        </div>
      </div>
    </div>
  );
}
