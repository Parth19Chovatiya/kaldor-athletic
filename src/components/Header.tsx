"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { FloorStatusPill } from "@/components/FloorStatusPill";
import { InstallAppButton } from "@/components/InstallAppButton";

interface HeaderProps {
  onOpenTrial: () => void;
  onOpenPass: () => void;
  onOpenOps: () => void;
}

export function Header({ onOpenTrial, onOpenPass, onOpenOps }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[var(--line)]/80 bg-[var(--bg)]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Monogram + Wordmark */}
        <a href="#top" className="flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap sm:gap-2.5">
          <span className="font-display flex size-8 shrink-0 items-center justify-center rounded-full border border-[var(--ink)]/20 bg-[var(--surface)] text-lg font-medium text-[var(--ink)]">
            K
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink)] sm:text-[13px] sm:tracking-[0.22em]">
            Kaldor Athletic
          </span>
        </a>

        {/* Center: Editorial Anchors */}
        <nav className="hidden items-center gap-8 text-sm text-[var(--ink-muted)] lg:flex" aria-label="Primary">
          <a href="#philosophy" className="transition-colors hover:text-[var(--ink)]">
            Philosophy
          </a>
          <a href="#spaces" className="transition-colors hover:text-[var(--ink)]">
            Spaces
          </a>
          <a href="#membership" className="transition-colors hover:text-[var(--ink)]">
            Membership
          </a>
        </nav>

        {/* Right: Quiet Floor Pill + Drawer Triggers */}
        <div className="flex items-center gap-2 sm:gap-3">
          <FloorStatusPill onClick={onOpenOps} />

          <button
            type="button"
            onClick={onOpenPass}
            data-testid="open-pass-btn"
            className="hidden cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-alt)] md:inline-flex"
          >
            Member Pass
          </button>

          <button
            type="button"
            onClick={onOpenOps}
            data-testid="open-ops-btn"
            className="hidden cursor-pointer px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] md:inline-flex"
          >
            Desk
          </button>

          <button
            type="button"
            onClick={onOpenTrial}
            data-testid="open-trial-btn"
            className="hidden cursor-pointer rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)] sm:inline-flex"
          >
            Book Trial
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] lg:hidden"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-3 text-sm">
            <a href="#philosophy" onClick={() => setMobileOpen(false)} className="py-1 text-[var(--ink-muted)]">
              Philosophy
            </a>
            <a href="#spaces" onClick={() => setMobileOpen(false)} className="py-1 text-[var(--ink-muted)]">
              Spaces
            </a>
            <a href="#membership" onClick={() => setMobileOpen(false)} className="py-1 text-[var(--ink-muted)]">
              Membership
            </a>
            <div className="mt-2 flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenPass();
                }}
                className="flex-1 rounded-full border border-[var(--line)] bg-[var(--bg)] py-2.5 text-xs font-medium"
              >
                Member Pass
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenOps();
                }}
                className="flex-1 rounded-full border border-[var(--line)] bg-[var(--bg)] py-2.5 text-xs font-medium"
              >
                Ops Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenTrial();
                }}
                className="w-full rounded-full bg-[var(--ink)] py-2.5 text-xs font-medium text-[var(--surface)]"
              >
                Book Trial Pass
              </button>
              <div className="w-full pt-1">
                <InstallAppButton variant="outline" className="w-full py-2.5" />
              </div>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
