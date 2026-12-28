"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarPlus,
  Compass,
  Dumbbell,
  FileSpreadsheet,
  QrCode,
  ReceiptIndianRupee,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: "Jump to room" | "Open workspace";
  icon: typeof Compass;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onJumpRoom,
  onOpenTrial,
  onOpenPass,
  onOpenOps,
  onOpenCoach,
  onOpenPlans,
}: {
  open: boolean;
  onClose: () => void;
  onJumpRoom: (stopIdx: number) => void;
  onOpenTrial: (planName?: string) => void;
  onOpenPass: () => void;
  onOpenOps: () => void;
  onOpenCoach: () => void;
  onOpenPlans: (tab?: "billing" | "plans" | "import") => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(
    () => [
      { id: "r-hall", label: "Main Hall", hint: "Opening view", group: "Jump to room", icon: Compass, run: () => onJumpRoom(0) },
      { id: "r-weights", label: "Platforms & Weights", hint: "6 oak Olympic bays", group: "Jump to room", icon: Compass, run: () => onJumpRoom(1) },
      { id: "r-ethos", label: "Club Ethos & Rooms", hint: "Live crowd & room switcher", group: "Jump to room", icon: Compass, run: () => onJumpRoom(2) },
      { id: "r-plans", label: "Memberships", hint: "Find your right tier", group: "Jump to room", icon: Compass, run: () => onJumpRoom(3) },
      { id: "r-pilot", label: "14-Day Pilot", hint: "Launch under your brand", group: "Jump to room", icon: Compass, run: () => onJumpRoom(4) },
      { id: "w-trial", label: "Book a Trial Pass", hint: "Reserve first visit", group: "Open workspace", icon: CalendarPlus, run: () => onOpenTrial() },
      { id: "w-pass", label: "Member Pass", hint: "90s rotating QR, rest timer & receipts", group: "Open workspace", icon: QrCode, run: onOpenPass },
      { id: "w-desk", label: "Daily Desk", hint: "Floor override, QR gate & audit log", group: "Open workspace", icon: SlidersHorizontal, run: onOpenOps },
      { id: "w-coach", label: "Coach Studio", hint: "PT credits, sets & macro notes", group: "Open workspace", icon: Dumbbell, run: onOpenCoach },
      { id: "w-billing", label: "UPI Approvals & GST", hint: "Issue CGST/SGST tax invoices", group: "Open workspace", icon: ReceiptIndianRupee, run: () => onOpenPlans("billing") },
      { id: "w-plans", label: "Edit Membership Tiers", hint: "Change INR prices live", group: "Open workspace", icon: ReceiptIndianRupee, run: () => onOpenPlans("plans") },
      { id: "w-csv", label: "CSV Import Check", hint: "Dry-run your roster locally", group: "Open workspace", icon: FileSpreadsheet, run: () => onOpenPlans("import") },
    ],
    [onJumpRoom, onOpenTrial, onOpenPass, onOpenOps, onOpenCoach, onOpenPlans]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-[#191612]/42 px-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump"
      data-testid="command-palette"
      onClick={onClose}
    >
      <div
        className="ka-paper cmd-pop w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
          <Search className="size-4 shrink-0 text-[var(--ink-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a room, QR gate, coach, or GST invoice..."
            data-testid="command-palette-input"
            className="w-full bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]/75"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick jump"
            className="flex size-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-[var(--ink-muted)]">
              No matches for &ldquo;{query}&rdquo;. Try &ldquo;QR&rdquo;, &ldquo;GST&rdquo;, or &ldquo;Weights&rdquo;.
            </p>
          ) : (
            (["Jump to room", "Open workspace"] as const).map((group) => {
              const rows = filtered.filter((i) => i.group === group);
              if (rows.length === 0) return null;
              return (
                <div key={group} className="mb-2 last:mb-0">
                  <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-[var(--ink-muted)]">
                    {group}
                  </p>
                  {rows.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`cmd-${item.id}`}
                        onClick={() => {
                          onClose();
                          item.run();
                        }}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-alt)]"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)]">
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate text-sm font-medium text-[var(--ink)]">
                            {item.label}
                          </strong>
                          <span className="block truncate text-xs text-[var(--ink-muted)]">
                            {item.hint}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--line)] bg-[var(--bg)] px-4 py-2 text-[11px] text-[var(--ink-muted)]">
          <span>Press Esc to close</span>
          <span className="font-hand text-base text-[var(--accent)]">Shortcuts save the front desk seconds</span>
        </div>
      </div>
    </div>
  );
}
