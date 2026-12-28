"use client";

import { CalendarPlus, Compass, QrCode, SlidersHorizontal } from "lucide-react";

interface MobileAppDockProps {
  activeDrawer: "none" | "pass" | "ops" | "trial" | "coach" | "plans";
  onHome: () => void;
  onOpenPass: () => void;
  onOpenOps: () => void;
  onOpenTrial: () => void;
}

export function MobileAppDock({
  activeDrawer,
  onHome,
  onOpenPass,
  onOpenOps,
  onOpenTrial,
}: MobileAppDockProps) {
  const items = [
    { id: "none" as const, label: "Tour", icon: Compass, onClick: onHome, testId: "dock-club" },
    { id: "pass" as const, label: "Pass", icon: QrCode, onClick: onOpenPass, testId: "dock-pass" },
    { id: "ops" as const, label: "Desk", icon: SlidersHorizontal, onClick: onOpenOps, testId: "dock-ops" },
    { id: "trial" as const, label: "Trial", icon: CalendarPlus, onClick: onOpenTrial, testId: "dock-trial" },
  ];

  return (
    <nav
      aria-label="Mobile app navigation"
      data-testid="mobile-app-dock"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[rgba(232,180,138,0.22)] bg-[#150B04]/82 px-2 pt-2 backdrop-blur-xl md:hidden safe-pb"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              onClick={item.onClick}
              className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95 ${
                item.id === "trial"
                  ? "bg-[var(--apricot)] text-[#2a1406]"
                  : active
                    ? "bg-[var(--copper)]/28 text-[var(--apricot)]"
                    : "text-white/70 hover:text-white"
              }`}
            >
              <Icon className="size-4" />
              <span className="text-[10px] font-semibold uppercase tracking-wide leading-none">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
