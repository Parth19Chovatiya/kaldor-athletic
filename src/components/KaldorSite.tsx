"use client";

import { useCallback, useEffect, useState } from "react";
import { KaldorWalkthrough } from "@/components/KaldorWalkthrough";
import { TrialDrawer } from "@/components/TrialDrawer";
import { MemberPassDrawer } from "@/components/MemberPassDrawer";
import { OpsDrawer } from "@/components/OpsDrawer";
import { CoachDrawer } from "@/components/CoachDrawer";
import { PlansDrawer } from "@/components/PlansDrawer";
import { InvoicePrintView } from "@/components/InvoicePrintView";
import { MobileAppDock } from "@/components/MobileAppDock";
import { CommandPalette } from "@/components/CommandPalette";
import type { GstInvoice } from "@/types/kaldor";

const STOP_TARGETS = [0, 2.9, 4.95, 6.95, 9.45];

export function KaldorSite() {
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialPlan, setTrialPlan] = useState<string | undefined>(undefined);
  const [passOpen, setPassOpen] = useState(false);
  const [opsOpen, setOpsOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [plansInitialTab, setPlansInitialTab] = useState<"billing" | "plans" | "import">("billing");
  const [activeInvoice, setActiveInvoice] = useState<GstInvoice | null>(null);

  const closeAllDrawers = useCallback(() => {
    setTrialOpen(false);
    setPassOpen(false);
    setOpsOpen(false);
    setCoachOpen(false);
    setPlansOpen(false);
    setCmdOpen(false);
  }, []);

  const jumpToRoom = useCallback((stopIdx: number) => {
    closeAllDrawers();
    const t = STOP_TARGETS[Math.max(0, Math.min(STOP_TARGETS.length - 1, stopIdx))] ?? 0;
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: (t / 9.8) * maxS, behavior: "smooth" });
  }, [closeAllDrawers]);

  const openTrial = useCallback((planName?: string) => {
    setTrialPlan(planName);
    closeAllDrawers();
    setTrialOpen(true);
  }, [closeAllDrawers]);

  const openCoach = useCallback(() => {
    closeAllDrawers();
    setCoachOpen(true);
  }, [closeAllDrawers]);

  const openPlans = useCallback((tab: "billing" | "plans" | "import" = "billing") => {
    setPlansInitialTab(tab);
    closeAllDrawers();
    setPlansOpen(true);
  }, [closeAllDrawers]);

  const openPass = useCallback(() => {
    closeAllDrawers();
    setPassOpen(true);
  }, [closeAllDrawers]);

  const openOps = useCallback(() => {
    closeAllDrawers();
    setOpsOpen(true);
  }, [closeAllDrawers]);

  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash;
      if (h === "#pass") openPass();
      else if (h === "#ops") openOps();
      else if (h === "#coach") openCoach();
      else if (h === "#plans") openPlans("plans");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [openCoach, openOps, openPass, openPlans]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const activeDrawer = passOpen
    ? "pass"
    : opsOpen
      ? "ops"
      : trialOpen
        ? "trial"
        : coachOpen
          ? "coach"
          : plansOpen
            ? "plans"
            : "none";

  return (
    <div className="paper-grain">
      <KaldorWalkthrough
        onOpenTrial={openTrial}
        onOpenPass={openPass}
        onOpenOps={openOps}
        onOpenCoach={openCoach}
        onOpenPlans={openPlans}
        onOpenCommand={() => setCmdOpen(true)}
      />

      <MobileAppDock
        activeDrawer={activeDrawer}
        onHome={() => {
          closeAllDrawers();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenPass={openPass}
        onOpenOps={openOps}
        onOpenTrial={() => openTrial()}
      />

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onJumpRoom={jumpToRoom}
        onOpenTrial={openTrial}
        onOpenPass={openPass}
        onOpenOps={openOps}
        onOpenCoach={openCoach}
        onOpenPlans={openPlans}
      />

      <TrialDrawer open={trialOpen} onClose={() => setTrialOpen(false)} planInterest={trialPlan} />
      <MemberPassDrawer
        open={passOpen}
        onClose={() => setPassOpen(false)}
        onOpenInvoice={(inv) => setActiveInvoice(inv)}
      />
      <OpsDrawer
        open={opsOpen}
        onClose={() => setOpsOpen(false)}
        onOpenCoach={openCoach}
        onOpenPlans={() => openPlans("billing")}
      />
      <CoachDrawer open={coachOpen} onClose={() => setCoachOpen(false)} />
      <PlansDrawer
        open={plansOpen}
        onClose={() => setPlansOpen(false)}
        initialTab={plansInitialTab}
        onOpenInvoice={(inv) => setActiveInvoice(inv)}
      />
      <InvoicePrintView invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
    </div>
  );
}
