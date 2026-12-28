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
      className="no-print fixed inset-0 z-50 flex justify-end bg-[#0B0502]/65 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`drawer-panel flex h-full w-full flex-col border-l border-[rgba(232,180,138,0.28)] text-white shadow-2xl ${maxWidthClass}`}
        style={{
          background: "linear-gradient(165deg, rgba(46, 23, 10, 0.94), rgba(18, 9, 4, 0.97))",
          backdropFilter: "blur(22px) saturate(1.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-5 sm:px-7">
          <div>
            {subtitle ? (
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--apricot)]">
                {subtitle}
              </p>
            ) : null}
            <h2 className="font-display mt-1 text-2xl font-extrabold uppercase leading-none tracking-tight text-white">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface-alt)]/70 text-white transition-colors hover:border-[var(--apricot)] hover:text-[var(--apricot)]"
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
