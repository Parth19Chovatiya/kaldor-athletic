"use client";

import { useEffect, useState } from "react";
import { CopperlineFlythrough } from "@/components/CopperlineFlythrough";
import { TrialDrawer } from "@/components/TrialDrawer";
import { MemberPassDrawer } from "@/components/MemberPassDrawer";
import { OpsDrawer } from "@/components/OpsDrawer";
import { CoachDrawer } from "@/components/CoachDrawer";
import { PlansDrawer } from "@/components/PlansDrawer";
import { InvoicePrintView } from "@/components/InvoicePrintView";
import { MobileAppDock } from "@/components/MobileAppDock";
import type { GstInvoice } from "@/types/kaldor";

export function KaldorSite() {
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialPlan, setTrialPlan] = useState<string | undefined>(undefined);
  const [passOpen, setPassOpen] = useState(false);
  const [opsOpen, setOpsOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [plansInitialTab, setPlansInitialTab] = useState<"billing" | "plans" | "import">("billing");
  const [activeInvoice, setActiveInvoice] = useState<GstInvoice | null>(null);

  const closeAllDrawers = () => {
    setTrialOpen(false);
    setPassOpen(false);
    setOpsOpen(false);
    setCoachOpen(false);
    setPlansOpen(false);
  };

  const openTrial = (planName?: string) => {
    setTrialPlan(planName);
    closeAllDrawers();
    setTrialOpen(true);
  };

  const openCoach = () => {
    closeAllDrawers();
    setCoachOpen(true);
  };

  const openPlans = (tab: "billing" | "plans" | "import" = "billing") => {
    setPlansInitialTab(tab);
    closeAllDrawers();
    setPlansOpen(true);
  };

  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash;
      if (h === "#pass") {
        closeAllDrawers();
        setPassOpen(true);
      } else if (h === "#ops") {
        closeAllDrawers();
        setOpsOpen(true);
      } else if (h === "#coach") {
        openCoach();
      } else if (h === "#plans") {
        openPlans("plans");
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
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
    <>
      <CopperlineFlythrough
        onOpenTrial={openTrial}
        onOpenPass={() => {
          closeAllDrawers();
          setPassOpen(true);
        }}
        onOpenOps={() => {
          closeAllDrawers();
          setOpsOpen(true);
        }}
        onOpenCoach={openCoach}
        onOpenPlans={openPlans}
      />

      <MobileAppDock
        activeDrawer={activeDrawer}
        onHome={() => {
          closeAllDrawers();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenPass={() => {
          closeAllDrawers();
          setPassOpen(true);
        }}
        onOpenOps={() => {
          closeAllDrawers();
          setOpsOpen(true);
        }}
        onOpenTrial={() => openTrial()}
      />

      {/* All-in-one Frosted Copper Glass Drawers */}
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
    </>
  );
}
