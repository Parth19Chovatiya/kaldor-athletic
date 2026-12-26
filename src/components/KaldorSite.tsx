"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock, MapPin } from "lucide-react";
import { Header } from "@/components/Header";
import { CountUpStat, Reveal } from "@/components/Reveal";
import { TrialDrawer } from "@/components/TrialDrawer";
import { MemberPassDrawer } from "@/components/MemberPassDrawer";
import { OpsDrawer } from "@/components/OpsDrawer";
import { CoachDrawer } from "@/components/CoachDrawer";
import { PlansDrawer } from "@/components/PlansDrawer";
import { InvoicePrintView } from "@/components/InvoicePrintView";
import { InstallAppButton } from "@/components/InstallAppButton";
import { MobileAppDock } from "@/components/MobileAppDock";
import { formatInr, useKaldor } from "@/lib/kaldor-store";
import type { GstInvoice } from "@/types/kaldor";

function EditorialImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EDE7DC] via-[#DFD7CA] to-[#CBBFA9] ${className}`}
        aria-label={alt}
      >
        <span className="font-display text-2xl italic text-[var(--ink-muted)]">Kaldor Athletic</span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] ${className}`}
    />
  );
}

export function KaldorSite() {
  const { state, floor } = useKaldor();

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

  const activeDrawer = passOpen ? "pass" : opsOpen ? "ops" : trialOpen ? "trial" : "none";

  const statusDot =
    floor.resolved === "full"
      ? "bg-[var(--alert)]"
      : floor.resolved === "busy"
        ? "bg-[var(--warn)]"
        : "bg-[var(--ok)]";

  return (
    <div id="top" className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <Header
        onOpenTrial={() => openTrial()}
        onOpenPass={() => setPassOpen(true)}
        onOpenOps={() => setOpsOpen(true)}
      />

      {/* ============================ HERO ============================ */}
      <section className="no-print relative flex min-h-[calc(100svh-4rem)] flex-col justify-between overflow-hidden">
        <div className="absolute inset-0">
          <EditorialImage src="/images/hero-gym.jpg" alt="Sunlit Kaldor Athletic travertine strength hall" />
          <div
            aria-hidden="true"
            className="absolute inset-0 sm:hidden"
            style={{
              background:
                "linear-gradient(180deg, rgba(246,243,238,0.88) 0%, rgba(246,243,238,0.78) 52%, rgba(246,243,238,0.92) 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden sm:block"
            style={{
              background:
                "linear-gradient(96deg, rgba(246,243,238,0.92) 0%, rgba(246,243,238,0.74) 38%, rgba(246,243,238,0.16) 72%, rgba(30,27,24,0.08) 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-36"
            style={{
              background: "linear-gradient(to bottom, transparent, rgba(246,243,238,0.92))",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center px-4 pb-10 pt-14 sm:px-6 sm:pb-16 sm:pt-20 lg:px-8">
          <div className="max-w-xl">
            <h1 className="font-display text-[3.1rem] font-medium leading-[0.96] tracking-tight text-[var(--ink)] sm:text-7xl lg:text-[5.5rem]">
              Built for <span className="italic text-[var(--accent)]">quiet</span> strength.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              A sunlit architectural strength and recovery club capped at 420 members. Warm stone, unhurried platforms, and calm daylight from sunrise to close.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openTrial()}
                data-testid="hero-book-trial"
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-[var(--ink)] px-7 py-3.5 text-sm font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
              >
                Book a Trial Pass
                <ArrowRight className="size-4" />
              </button>
              <a
                href="#membership"
                className="inline-flex min-h-[48px] items-center rounded-full border border-[var(--ink)]/20 bg-[var(--surface)]/80 px-6 py-3.5 text-sm font-medium text-[var(--ink)] backdrop-blur-sm transition-colors hover:bg-[var(--surface)]"
              >
                Explore Membership
              </a>
            </div>
          </div>
        </div>

        {/* Clean Bottom Status Strip */}
        <div className="relative z-10 border-t border-[var(--line)] bg-[var(--surface)]/92 pb-20 backdrop-blur-md md:pb-0">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-4 py-4 text-xs sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)]">
                <span className={`size-2 rounded-full ${statusDot}`} />
                Floor Status: {floor.label}
              </span>
              <span className="tabular-nums-mono text-[var(--ink-muted)]">
                {floor.liveCount}/{floor.capacity} athletes
              </span>
              <span className="hidden text-[var(--line)] sm:inline">|</span>
              <span className="text-[var(--ink-muted)]" data-testid="hero-floor-note">
                {floor.note}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
              <Clock className="size-3.5 text-[var(--brass)]" />
              Quiet window: {floor.quietWindow}
            </span>
          </div>
        </div>
      </section>

      {/* ========================= PHILOSOPHY ========================= */}
      <section id="philosophy" className="no-print border-b border-[var(--line)] px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 lg:grid-cols-12">
          <Reveal className="flex flex-col gap-8 lg:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[var(--accent)]">
              Philosophy
            </p>
            <blockquote className="font-display text-4xl font-normal italic leading-[1.18] text-[var(--ink)] sm:text-5xl">
              &ldquo;Strength does not require noise, strobe lights, or crowded mirrors. It asks only for light, space, and disciplined repetition.&rdquo;
            </blockquote>
            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-muted)]">
              Every detail at Kaldor Athletic is composed to lower cortisol before your first warm-up set — honed travertine acoustics, capped membership density, calibrated steel, and private cedar recovery bays.
            </p>

            {/* Count-up Club Metrics */}
            <div className="grid grid-cols-2 gap-8 border-t border-[var(--line)] pt-8 sm:grid-cols-4">
              <div>
                <p className="font-display text-4xl font-medium text-[var(--ink)]">
                  <CountUpStat target={420} />
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Members capped</p>
              </div>
              <div>
                <p className="font-display text-4xl font-medium text-[var(--ink)]">
                  <CountUpStat target={14000} />
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Sq ft sunlit hall</p>
              </div>
              <div>
                <p className="tabular-nums-mono font-display text-4xl font-medium text-[var(--ink)]">
                  05:30
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Daily opening</p>
              </div>
              <div>
                <p className="tabular-nums-mono font-display text-4xl font-medium text-[var(--ink)]">
                  1:4
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Coach ratio</p>
              </div>
            </div>
          </Reveal>

          <Reveal delayMs={120} className="lg:col-span-5">
            <div className="group aspect-[3/4] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]">
              <EditorialImage
                src="/images/philosophy-studio.jpg"
                alt="Sunlit travertine studio corner with walnut bench and cast iron kettlebell"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* =========================== SPACES =========================== */}
      <section id="spaces" className="no-print bg-[var(--surface-alt)]/55 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Reveal className="mb-16 max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[var(--accent)]">
              Training Spaces
            </p>
            <h2 className="font-display mt-3 text-5xl font-medium leading-[1.02] tracking-tight text-[var(--ink)] sm:text-6xl">
              Four rooms crafted around daylight and focus.
            </h2>
          </Reveal>

          <div className="flex flex-col gap-16">
            {state.spaces.map((space, idx) => {
              const reversed = idx % 2 === 1;
              return (
                <Reveal key={space.id} delayMs={60}>
                  <article className="group grid grid-cols-1 items-center gap-8 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6 lg:grid-cols-12 lg:gap-12">
                    <div
                      className={`aspect-[16/10] overflow-hidden rounded-2xl bg-[var(--surface-alt)] lg:col-span-7 ${
                        reversed ? "lg:order-2" : ""
                      }`}
                    >
                      <EditorialImage src={space.image} alt={space.title} />
                    </div>
                    <div className={`flex flex-col gap-4 px-2 py-2 lg:col-span-5 ${reversed ? "lg:order-1" : ""}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--brass)]">
                          {space.subtitle}
                        </span>
                        <span className="tabular-nums-mono rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[11px] text-[var(--ink)]">
                          {space.currentAthletes}/{space.capacity} now
                        </span>
                      </div>
                      <h3 className="font-display text-4xl font-medium leading-tight text-[var(--ink)]">
                        {space.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                        {space.description}
                      </p>
                      <p className="mt-2 border-t border-[var(--line)] pt-4 font-mono text-xs text-[var(--ink-muted)]">
                        {space.detail}
                      </p>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================= MEMBERSHIP ========================= */}
      <section id="membership" className="no-print px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Reveal className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[var(--accent)]">
                Membership
              </p>
              <h2 className="font-display mt-3 text-5xl font-medium leading-[1.02] text-[var(--ink)] sm:text-6xl">
                Transparent tiers, GST inclusive.
              </h2>
            </div>
            <p className="max-w-sm text-sm text-[var(--ink-muted)]">
              Every membership includes your digital QR keycard, printable GST invoice (CGST 9% + SGST 9%), and towel service.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {state.plans.map((plan, idx) => (
              <Reveal key={plan.id} delayMs={idx * 70}>
                <div
                  className={`flex h-full flex-col justify-between rounded-3xl border bg-[var(--surface)] p-8 transition-shadow hover:shadow-lg ${
                    plan.featured ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/25" : "border-[var(--line)]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                        {plan.durationDays} days
                      </span>
                      {plan.featured ? (
                        <span className="rounded-full bg-[var(--accent)] px-3 py-0.5 text-[11px] font-medium text-[var(--surface)]">
                          Most chosen
                        </span>
                      ) : null}
                    </div>
                    <h3 className="font-display mt-3 text-4xl font-medium text-[var(--ink)]">
                      {plan.name}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">{plan.tagline}</p>

                    <div className="my-6 border-y border-[var(--line)] py-5">
                      <p className="tabular-nums-mono text-4xl font-semibold text-[var(--ink)]">
                        {formatInr(plan.priceInr)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        {plan.accessWindow} · {plan.ptCredits} PT credits · {plan.freezeDays} freeze days
                      </p>
                    </div>

                    <ul className="flex flex-col gap-3 text-sm text-[var(--ink)]/90">
                      {plan.perks.map((perk) => (
                        <li key={perk} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-[var(--ok)]" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => openTrial(plan.name)}
                    className={`mt-8 w-full cursor-pointer rounded-full py-3.5 text-sm font-medium transition-colors ${
                      plan.featured
                        ? "bg-[var(--ink)] text-[var(--surface)] hover:bg-[var(--accent)]"
                        : "border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:bg-[var(--surface-alt)]"
                    }`}
                  >
                    Select Plan
                  </button>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ====================== 14-DAY PILOT OFFER ====================== */}
      <section className="no-print border-t border-[var(--line)] bg-[var(--ink)] px-4 py-16 text-[var(--surface)] sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[var(--brass)]">
              14-Day Migration Pilot
            </p>
            <h2 className="font-display mt-2 text-4xl font-medium leading-tight sm:text-5xl">
              Book your custom launch with a free <span className="italic text-[var(--accent)]">CSV import</span> check.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--surface)]/72">
              Zero downtime switchover: validate your existing member CSV locally in the browser, keep your pricing tiers live, and pilot the QR desk for 14 days under your club&apos;s name.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openPlans("import")}
              data-testid="open-csv-pilot-btn"
              className="cursor-pointer rounded-full bg-[var(--surface)] px-6 py-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--surface)]"
            >
              Run CSV Import Check
            </button>
            <button
              type="button"
              onClick={() => openTrial("14-Day Launch Pilot")}
              className="cursor-pointer rounded-full border border-[var(--surface)]/25 px-6 py-3.5 text-xs font-semibold text-[var(--surface)] transition-colors hover:bg-[var(--surface)]/10"
            >
              Book Custom Launch
            </button>
          </div>
        </div>
      </section>

      {/* =========================== FOOTER =========================== */}
      <footer className="no-print border-t border-[var(--line)] bg-[var(--surface-alt)]/55 px-4 pb-28 pt-14 sm:px-6 md:py-16 lg:px-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[var(--ink)]">
              Kaldor Athletic
            </p>
            <p className="font-display mt-3 max-w-sm text-2xl italic text-[var(--ink-muted)]">
              Warm stone, calibrated steel, and unhurried hours.
            </p>
            <p className="mt-4 inline-flex items-start gap-2 text-xs text-[var(--ink-muted)]">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-[var(--accent)]" />
              {state.clubAddress}
            </p>
          </div>

          <div className="flex flex-col gap-2 text-sm text-[var(--ink-muted)] md:col-span-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--ink)]">Hours</p>
            <p>Mon – Sat · 05:30 AM – 10:30 PM</p>
            <p>Sunday · 07:00 AM – 06:00 PM</p>
            <p className="mt-1 text-xs">GSTIN: {state.clubGstin}</p>
          </div>

          <div className="flex flex-col gap-2 text-sm text-[var(--ink-muted)] md:col-span-2">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--ink)]">Club</p>
            <a href="#philosophy" className="hover:text-[var(--ink)]">Philosophy</a>
            <a href="#spaces" className="hover:text-[var(--ink)]">Spaces</a>
            <a href="#membership" className="hover:text-[var(--ink)]">Membership</a>
          </div>

          <div className="flex flex-col gap-2 text-sm text-[var(--ink-muted)] md:col-span-2">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--ink)]">Access</p>
            <button type="button" onClick={() => setPassOpen(true)} className="cursor-pointer text-left hover:text-[var(--ink)]">
              Member Pass
            </button>
            <button type="button" onClick={() => setOpsOpen(true)} className="cursor-pointer text-left hover:text-[var(--ink)]">
              Daily Desk (QR)
            </button>
            <button type="button" onClick={openCoach} className="cursor-pointer text-left hover:text-[var(--ink)]">
              Coach Studio
            </button>
            <button type="button" onClick={() => openPlans("billing")} className="cursor-pointer text-left hover:text-[var(--ink)]">
              Billing &amp; Plans
            </button>
            <button type="button" onClick={() => openTrial()} className="cursor-pointer text-left hover:text-[var(--accent)]">
              Book Trial
            </button>
            <div className="pt-2">
              <InstallAppButton variant="outline" />
            </div>
          </div>
        </div>

        <div className="mx-auto mt-12 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] pt-6 text-xs text-[var(--ink-muted)]">
          <p>© {new Date().getFullYear()} Kaldor Athletic. All rights reserved.</p>
          <p className="font-mono text-[10px] uppercase tracking-widest">Installable Web App · PWA</p>
        </div>
      </footer>

      {/* ==================== MOBILE APP DOCK ==================== */}
      <MobileAppDock
        activeDrawer={activeDrawer}
        onHome={() => {
          setPassOpen(false);
          setOpsOpen(false);
          setTrialOpen(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenPass={() => {
          setOpsOpen(false);
          setTrialOpen(false);
          setPassOpen(true);
        }}
        onOpenOps={() => {
          setPassOpen(false);
          setTrialOpen(false);
          setOpsOpen(true);
        }}
        onOpenTrial={() => openTrial()}
      />

      {/* ==================== ALL-IN-ONE DRAWERS ==================== */}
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
