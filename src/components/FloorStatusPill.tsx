"use client";

import { useKaldor } from "@/lib/kaldor-store";

export function FloorStatusPill({ onClick }: { onClick?: () => void }) {
  const { floor } = useKaldor();

  const colorMap = {
    quiet: { dot: "bg-[var(--ok)]", text: "text-[var(--ok)]", border: "border-[var(--ok)]/25", bg: "bg-[var(--ok)]/8" },
    busy: { dot: "bg-[var(--warn)]", text: "text-[var(--warn)]", border: "border-[var(--warn)]/30", bg: "bg-[var(--warn)]/10" },
    full: { dot: "bg-[var(--alert)]", text: "text-[var(--alert)]", border: "border-[var(--alert)]/30", bg: "bg-[var(--alert)]/10" },
  }[floor.resolved];

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="floor-status-pill"
      aria-label={`Current floor status: ${floor.label}`}
      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-85 ${colorMap.border} ${colorMap.bg} ${colorMap.text}`}
    >
      <span className="relative flex size-2">
        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-55 ${colorMap.dot}`} />
        <span className={`relative inline-flex size-2 rounded-full ${colorMap.dot}`} />
      </span>
      <span>{floor.label}</span>
    </button>
  );
}
