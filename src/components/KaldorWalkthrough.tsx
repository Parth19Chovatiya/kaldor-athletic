"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { FloorStatusPill } from "@/components/FloorStatusPill";
import { formatInr, useKaldor } from "@/lib/kaldor-store";

const PLAN_PHOTOS = [
  "/images/space-conditioning.jpg",
  "/images/space-recovery.jpg",
  "/images/space-coaching.jpg",
];

function clamp(v: number, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}
function lin(t: number, a: number, b: number) {
  return clamp((t - a) / (b - a));
}
function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function easeOut(x: number) {
  return 1 - Math.pow(1 - x, 3);
}
function easeIn(x: number) {
  return x * x * x;
}
function easeIO(x: number) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function applyShow(el: HTMLElement | null, op: number, transform: string, blurPx = 0) {
  if (!el) return;
  const o = clamp(op);
  el.style.opacity = o.toFixed(4);
  el.style.visibility = o < 0.01 ? "hidden" : "visible";
  el.style.transform = transform;
  el.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : "none";
}

export interface KaldorWalkthroughProps {
  onOpenTrial: (planName?: string) => void;
  onOpenPass: () => void;
  onOpenOps: () => void;
  onOpenCoach: () => void;
  onOpenPlans: (tab?: "billing" | "plans" | "import") => void;
}

export function KaldorWalkthrough({
  onOpenTrial,
  onOpenPass,
  onOpenOps,
  onOpenCoach,
  onOpenPlans,
}: KaldorWalkthroughProps) {
  const { state, floor } = useKaldor();

  // 5 layered sunlit camera plates
  const bgHeroRef = useRef<HTMLDivElement>(null);
  const bgWeightsRef = useRef<HTMLDivElement>(null);
  const bgCondRef = useRef<HTMLDivElement>(null);
  const bgRecRef = useRef<HTMLDivElement>(null);
  const bgStudioRef = useRef<HTMLDivElement>(null);
  const bgFinaleRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<HTMLDivElement>(null);
  const signARef = useRef<HTMLDivElement>(null);
  const signBRef = useRef<HTMLDivElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const philRef = useRef<HTMLDivElement>(null);
  const plansRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const heroRef = useRef<HTMLDivElement>(null);
  const s1Ref = useRef<HTMLDivElement>(null);
  const s2Ref = useRef<HTMLDivElement>(null);
  const arrowsRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  const dot0Ref = useRef<HTMLButtonElement>(null);
  const dot1Ref = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  const slideManualRef = useRef<number | null>(null);
  const reelTimeRef = useRef<number>(0);

  const [zoneOpen, setZoneOpen] = useState(false);
  const [eliteLift, setEliteLift] = useState(false);
  const [searchHint, setSearchHint] = useState(false);
  const [activeStopLabel, setActiveStopLabel] = useState("Sunlit Hall");

  const jumpToT = (targetT: number) => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: (targetT / 9.8) * maxScroll, behavior: "smooth" });
  };

  const cycleNextStop = () => {
    const stops = [0, 3.3, 5.2, 7.0, 9.2];
    const cur = reelTimeRef.current;
    const next = stops.find((st) => st > cur + 0.35) ?? 0;
    jumpToT(next);
  };

  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let target = 0;
    let p = 0;
    let slideMix = 0;
    let mx = 0;
    let my = 0;
    let smx = 0;
    let smy = 0;
    let rafId = 0;
    let lastTs = performance.now();
    let lastLabel = "Sunlit Hall";

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      target = clamp(window.scrollY / maxScroll, 0, 1);
    };
    const onMove = (e: PointerEvent) => {
      if (reducedMotion || e.pointerType === "touch") return;
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    onScroll();

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (reducedMotion) {
        p = target;
        smx = 0;
        smy = 0;
      } else {
        p += (target - p) * (1 - Math.exp(-dt * 7));
        smx += (mx - smx) * (1 - Math.exp(-dt * 4));
        smy += (my - smy) * (1 - Math.exp(-dt * 4));
      }

      const T = p * 9.8;
      reelTimeRef.current = T;

      const label =
        T < 2.1
          ? "Sunlit Hall"
          : T < 4.2
            ? "Free Weights"
            : T < 6.0
              ? "Spaces & Ethos"
              : T < 7.7
                ? "Membership"
                : "Overview";
      if (label !== lastLabel) {
        lastLabel = label;
        setActiveStopLabel(label);
      }

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${clamp(p).toFixed(4)})`;
      }

      // Layered 3D depth-zoom camera plates (all our custom generated Kaldor images!)
      const px = -smx * 18;
      const py = -smy * 12;

      const setPlate = (el: HTMLElement | null, op: number, sc: number, tx = 0, ty = 0) => {
        if (!el) return;
        const o = clamp(op);
        el.style.opacity = o.toFixed(4);
        el.style.visibility = o < 0.008 ? "hidden" : "visible";
        el.style.transform = `translate3d(${(tx + px).toFixed(1)}px, ${(ty + py).toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
      };

      // 1. Hero travertine hall (0 -> 2.7)
      setPlate(bgHeroRef.current, 1 - lin(T, 1.9, 2.75), mix(1.02, 1.28, lin(T, 0, 2.7)), 0, mix(0, -18, lin(T, 0, 2.7)));
      // 2. Oak lifting platforms (1.9 -> 4.7)
      setPlate(
        bgWeightsRef.current,
        lin(T, 1.9, 2.6) * (1 - lin(T, 4.1, 4.75)),
        mix(1.04, 1.2, lin(T, 1.9, 4.7)),
        mix(24, -14, lin(T, 1.9, 4.7)),
        0
      );
      // 3. Conditioning deck (4.05 -> 5.55)
      setPlate(
        bgCondRef.current,
        lin(T, 4.05, 4.6) * (1 - lin(T, 5.05, 5.55)),
        mix(1.04, 1.15, lin(T, 4.05, 5.55)),
        mix(-18, 12, lin(T, 4.05, 5.55)),
        0
      );
      // 4. Cedar mobility & recovery (5.0 -> 6.35)
      setPlate(
        bgRecRef.current,
        lin(T, 5.0, 5.5) * (1 - lin(T, 5.9, 6.4)),
        mix(1.03, 1.14, lin(T, 5.0, 6.4)),
        mix(14, -10, lin(T, 5.0, 6.4)),
        0
      );
      // 5. Limestone philosophy studio behind Membership fan (5.85 -> 8.05)
      setPlate(
        bgStudioRef.current,
        lin(T, 5.85, 6.4) * (1 - lin(T, 7.5, 8.1)),
        mix(1.05, 1.13, lin(T, 5.85, 8.1)),
        0,
        mix(10, -8, lin(T, 5.85, 8.1))
      );
      // 6. Finale pull-back over sunlit hero hall (7.45 -> 9.8)
      setPlate(bgFinaleRef.current, lin(T, 7.45, 8.15), mix(1.22, 1.02, easeOut(lin(T, 7.45, 9.2))), 0, 0);

      // Scene 1600x900 cover-fit mapping (matches exact responsive brief maths)
      const iw = window.innerWidth;
      const ih = window.innerHeight;
      const S = Math.max(iw / 1600, ih / 900);
      const VW = iw / S;
      const VX0 = 800 - VW / 2;
      const narrow = VW < 760;
      const tight = VW < 560;
      const fx = (x: number, w: number, pad = 24) => Math.min(Math.max(x, VX0 + pad), VX0 + VW - w - pad);

      if (sceneRef.current) {
        sceneRef.current.style.transform = `translate(${-800 * S}px, ${-450 * S}px) scale(${S})`;
      }

      // Hanging perspective signs
      const turn = easeIO(lin(T, 2.0, 3.3));
      const placeSign = (
        el: HTMLElement | null,
        q: number,
        offX: number,
        offY: number,
        basePx: number,
        fadeIn: number
      ) => {
        if (!el) return;
        const sc = 1 / Math.max(0.08, 1 - q);
        const sx = 800 + turn * 720 + offX * sc;
        const sy = 445 + offY * sc;
        const blur = Math.max(0, sc - 2.4) * 1.4;
        const op = clamp(fadeIn) * (1 - lin(sc, 4.8, 8.2));
        el.style.fontSize = `${basePx}px`;
        applyShow(el, op, `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(${sc})`, blur / sc);
      };

      placeSign(signARef.current, easeIn(lin(T, 0, 1.55)) * 0.92, 0, -56, 40, 1);
      placeSign(signBRef.current, mix(-1.2, 0.9, easeIn(lin(T, 1.65, 3.15))), 0, -52, 34, lin(T, 1.65, 2.0));

      // Hero skewed italic headline fades smoothly as you glide inside
      const heroOut = easeIn(lin(T, 0.5, 1.6));
      if (heroRef.current) {
        heroRef.current.style.opacity = String(1 - heroOut);
        heroRef.current.style.visibility = heroOut > 0.98 ? "hidden" : "visible";
      }

      // Stop 2: Wall slogan + Strength Zone frosted travertine card
      const wIn = easeOut(lin(T, 2.35, 3.05));
      const wOut = easeIn(lin(T, 4.05, 4.5));
      const wallW = wallRef.current?.offsetWidth || 320;
      applyShow(
        wallRef.current,
        wIn * (1 - wOut) * 0.95,
        `translate(${fx(narrow ? 820 : 1020, wallW) - wOut * 280 + (1 - wIn) * 180}px, ${narrow ? 190 : 175}px) perspective(900px) rotateY(-8deg)`,
        (1 - wIn) * 6 + wOut * 8
      );

      const zIn = easeOut(lin(T, 2.45, 3.0));
      const zOut = lin(T, 4.05, 4.45);
      const zOp = zIn * (1 - zOut);
      if (zoneRef.current) zoneRef.current.style.pointerEvents = zOp > 0.5 ? "auto" : "none";
      applyShow(
        zoneRef.current,
        zOp,
        `translate(${fx(155, 350) - zOut * 140}px, ${narrow ? 395 : 320}px) perspective(1000px) rotateY(${narrow ? 6 : 12}deg) scale(${0.94 + 0.06 * zIn})`,
        (1 - zIn) * 10 + zOut * 10
      );

      // Stop 3: Philosophy & Live Metrics card (over Conditioning + Recovery!)
      const phIn = easeOut(lin(T, 4.35, 4.85));
      const phOut = easeIn(lin(T, 5.8, 6.2));
      const phOp = phIn * (1 - phOut);
      if (philRef.current) {
        philRef.current.style.pointerEvents = phOp > 0.5 ? "auto" : "none";
        applyShow(
          philRef.current,
          phOp,
          `translate(-50%, -50%) translateY(${(1 - phIn) * 28 - phOut * 24}px) scale(${0.96 + 0.04 * phIn})`,
          (1 - phIn) * 8 + phOut * 8
        );
      }

      // Stop 4: Receding 3D Membership Plans Fan (all our custom photos!)
      const pOut = easeIn(lin(T, 7.45, 7.95));
      const pw = tight ? 440 : 720;
      const pfit = Math.min(1, (VW - 90) / pw);
      if (plansRef.current) {
        plansRef.current.style.transformOrigin = "0 100%";
        plansRef.current.style.transform = `translate(${fx(narrow ? 190 : 380, pw * pfit, 20) - pOut * 36}px, ${270 + pOut * 55 + (1 - pfit) * 110}px) scale(${pfit * (1 - pOut * 0.42)})`;
        plansRef.current.style.pointerEvents = T > 6.25 && T < 7.5 ? "auto" : "none";
        plansRef.current.style.visibility = T > 5.9 && T < 8.05 ? "visible" : "hidden";
      }
      if (T <= 6.25 || T >= 7.5) setEliteLift(false);

      const t0s = [6.05, 6.25, 6.45];
      const scales = [0.84, 0.92, 1];
      t0s.forEach((t0, i) => {
        const k = easeOut(lin(T, t0, t0 + 0.35));
        const cardOp = k * (1 - lin(T, 7.55, 7.95));
        const cardEl = cardRefs.current[i];
        if (cardEl) {
          cardEl.style.marginRight = tight ? "-128px" : "18px";
          cardEl.style.zIndex = i === 2 ? "3" : i === 1 ? "2" : "1";
          cardEl.style.background = tight
            ? "linear-gradient(160deg, rgba(255, 252, 248, 0.96), rgba(237, 231, 220, 0.96))"
            : "";
          applyShow(
            cardEl,
            cardOp,
            `perspective(1200px) rotateY(${tight ? -8 : -10}deg) translateY(${(1 - k) * 32}px) scale(${scales[i]})`,
            (1 - k) * 10
          );
        }
      });

      // Stop 5: Sunlit Overview Slides (with our generated GIF reel preview!)
      const oIn = easeOut(lin(T, 7.75, 8.15));
      const autoSlide = lin(T, 8.85, 9.25);
      if (T < 8.75) slideManualRef.current = null;
      const goal = slideManualRef.current === null ? autoSlide : slideManualRef.current;
      slideMix += (goal - slideMix) * (slideManualRef.current === null ? 1 : 0.12);
      const sm = slideMix;

      applyShow(s1Ref.current, oIn * (1 - sm), `translateY(-50%) scale(${1.12 - 0.12 * oIn})`, (1 - oIn) * 10 + sm * 8);
      applyShow(s2Ref.current, oIn * sm, "translateY(-50%)", (1 - sm) * 8);
      if (s1Ref.current) s1Ref.current.style.pointerEvents = oIn * (1 - sm) > 0.5 ? "auto" : "none";
      if (s2Ref.current) s2Ref.current.style.pointerEvents = oIn * sm > 0.5 ? "auto" : "none";

      if (arrowsRef.current) {
        const ao = lin(T, 8.35, 8.7);
        arrowsRef.current.style.opacity = ao.toFixed(3);
        arrowsRef.current.style.pointerEvents = ao > 0.4 ? "auto" : "none";
      }
      if (dotsRef.current) dotsRef.current.style.opacity = oIn.toFixed(3);
      if (dot0Ref.current && dot1Ref.current) {
        const active2 = sm >= 0.5;
        dot0Ref.current.style.width = active2 ? "12px" : "34px";
        dot0Ref.current.style.background = active2 ? "rgba(30,27,24,0.28)" : "#C25E2E";
        dot1Ref.current.style.width = active2 ? "34px" : "12px";
        dot1Ref.current.style.background = active2 ? "#C25E2E" : "rgba(30,27,24,0.28)";
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  const displayPlans = state.plans.slice(0, 3);
  const eliteIdx = Math.max(0, displayPlans.length - 1);

  return (
    <div id="top" className="relative bg-[var(--bg)] text-[var(--ink)]">
      {/* PINNED SUNLIT 3D CAMERA STAGE */}
      <div className="no-print fixed inset-0 overflow-hidden bg-[var(--bg)]">
        {/* Layer 1: Hero Travertine Hall */}
        <div
          ref={bgHeroRef}
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/hero-gym.jpg')" }}
        />
        {/* Layer 2: Oak Platforms */}
        <div
          ref={bgWeightsRef}
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/space-weights.jpg')", opacity: 0, visibility: "hidden" }}
        />
        {/* Layer 3: Conditioning Deck */}
        <div
          ref={bgCondRef}
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/space-conditioning.jpg')", opacity: 0, visibility: "hidden" }}
        />
        {/* Layer 4: Cedar Mobility & Recovery */}
        <div
          ref={bgRecRef}
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/space-recovery.jpg')", opacity: 0, visibility: "hidden" }}
        />
        {/* Layer 5: Limestone Philosophy Studio */}
        <div
          ref={bgStudioRef}
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/philosophy-studio.jpg')", opacity: 0, visibility: "hidden" }}
        />
        {/* Layer 6: Finale Sunlit Pull-back */}
        <div
          ref={bgFinaleRef}
          aria-hidden="true"
          className="absolute -inset-8 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/hero-gym.jpg')", opacity: 0, visibility: "hidden" }}
        />

        {/* Warm Sunlit Readability Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(246,243,238,0.68) 0%, rgba(246,243,238,0.16) 22%, rgba(246,243,238,0.18) 68%, rgba(246,243,238,0.82) 100%)",
          }}
        />

        {/* 1600x900 SCENE LAYER */}
        <div
          ref={sceneRef}
          className="pointer-events-none absolute left-1/2 top-1/2 origin-top-left"
          style={{ width: 1600, height: 900 }}
        >
          {/* Sign A */}
          <div
            ref={signARef}
            className="font-display absolute left-0 top-0 whitespace-nowrap rounded-3xl border border-[#FFFCF8]/60 bg-[#F6F3EE]/62 px-7 py-3 text-center font-medium uppercase text-[var(--ink)] backdrop-blur-md"
            style={{ boxShadow: "0 18px 44px rgba(30,27,24,0.12)" }}
          >
            Kaldor
            <small className="mt-[0.18em] block font-mono text-[0.28em] font-semibold tracking-[0.38em] text-[var(--accent)]">
              Athletic Club
            </small>
          </div>

          {/* Sign B */}
          <div
            ref={signBRef}
            className="font-display absolute left-0 top-0 whitespace-nowrap text-center font-medium italic leading-[1.0] text-[var(--ink)]"
            style={{ textShadow: "0 6px 32px rgba(246,243,238,0.92)", opacity: 0 }}
          >
            Form over
            <br />
            noise.
          </div>

          {/* Wall Slogan */}
          <div
            ref={wallRef}
            className="font-display absolute left-0 top-0 whitespace-nowrap font-medium italic leading-[0.9] text-[#FFFCF8]"
            style={{ fontSize: 88, opacity: 0, textShadow: "0 10px 44px rgba(30,27,24,0.65)" }}
          >
            Built for
            <br />
            focus.
          </div>

          {/* Stop 2: Frosted Warm Travertine Zone Card */}
          <div
            ref={zoneRef}
            onMouseEnter={() => setZoneOpen(true)}
            onMouseLeave={() => setZoneOpen(false)}
            onClick={() => setZoneOpen((v) => !v)}
            data-testid="walkthrough-zone-card"
            className={`ka-glass ka-zone absolute left-0 top-0 w-[350px] origin-left p-7 ${zoneOpen ? "open" : ""}`}
            style={{ opacity: 0 }}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--accent)]">
              Training Bay 01
            </p>
            <h3 className="font-display mt-1 text-[38px] font-medium leading-[0.98] text-[var(--ink)]">
              Free Weights
              <br />
              &amp; Platforms
            </h3>
            <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink-muted)]">
              Six walnut-and-oak Olympic platforms with calibrated steel and calm daylight.{" "}
              <span className="tabular-nums-mono font-semibold text-[var(--ok)]">
                {state.spaces[0]?.currentAthletes ?? 7}/{state.spaces[0]?.capacity ?? 18} live.
              </span>
            </p>
            <div className="ka-zone-more">
              <div>
                <p className="pt-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brass)]">
                  Start a Program
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  jumpToT(6.95);
                }}
                className="h-[40px] cursor-pointer rounded-full bg-[var(--ink)] px-5 text-[13px] font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
              >
                Explore Tiers
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCoach();
                }}
                className="ka-zone-coach h-[40px] cursor-pointer whitespace-nowrap rounded-full border border-[var(--ink)]/35 bg-[var(--surface)]/70 px-4 text-[13px] font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                Book a Coach
              </button>
            </div>
          </div>

          {/* Stop 4: Receding 3D Membership Plans Fan (all our own photos!) */}
          <div
            ref={plansRef}
            id="plans"
            className="absolute left-0 top-0 flex items-end"
            style={{ perspective: "1200px", visibility: "hidden" }}
          >
            {displayPlans.map((plan, idx) => {
              const isLast = idx === eliteIdx;
              const isMid = idx === 1;
              return (
                <div
                  key={plan.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  onMouseEnter={() => isLast && setEliteLift(true)}
                  onMouseLeave={() => isLast && setEliteLift(false)}
                  data-testid={`walkthrough-plan-${plan.name.toLowerCase().replace(/\s+/g, "-")}`}
                  className={`ka-glass ka-plan relative w-[248px] shrink-0 origin-bottom p-3.5 transition-transform duration-500 ${
                    isLast && eliteLift ? "lift" : ""
                  }`}
                  style={{ opacity: 0, transitionTimingFunction: "var(--ease)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={PLAN_PHOTOS[idx % PLAN_PHOTOS.length]}
                    alt={`${plan.name} training space`}
                    className="h-[150px] w-full rounded-[14px] object-cover"
                  />
                  <div className="mt-3 flex items-baseline justify-between gap-1">
                    <h4 className="font-display text-[28px] font-medium leading-none text-[var(--ink)]">
                      {plan.name}
                    </h4>
                    <span className="tabular-nums-mono text-[13px] font-semibold text-[var(--accent)]">
                      {formatInr(plan.priceInr)}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--brass)]">
                    {plan.durationDays} days · {plan.ptCredits} PT
                  </p>
                  <p className="mt-1.5 min-h-[36px] text-[12.5px] leading-snug text-[var(--ink-muted)]">
                    {plan.tagline}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenTrial(plan.name)}
                    className={`mt-3 h-[38px] w-full cursor-pointer rounded-full text-[13px] font-medium transition-colors ${
                      isMid
                        ? "border border-[var(--ink)]/35 bg-transparent text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)]"
                        : "bg-[var(--ink)] text-[var(--surface)] hover:bg-[var(--accent)]"
                    }`}
                  >
                    {idx === 0 ? `Choose ${plan.name}` : "Start Free Trial"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stop 3: Centered Philosophy & Live Metrics Glass Card (screen space!) */}
        <div
          ref={philRef}
          className="ka-glass pointer-events-none fixed left-1/2 top-1/2 z-10 w-[min(640px,90vw)] p-6 text-center sm:p-9"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[var(--accent)]">
            Conditioning · Recovery · Ethos
          </p>
          <blockquote className="font-display mt-3 text-3xl font-normal italic leading-tight text-[var(--ink)] sm:text-4xl">
            &ldquo;Strength asks only for light, space, and disciplined repetition.&rdquo;
          </blockquote>
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-5 sm:grid-cols-4">
            <div>
              <p className="font-display text-3xl font-medium text-[var(--ink)]">420</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Capped members</p>
            </div>
            <div>
              <p className="font-display text-3xl font-medium text-[var(--ink)]">14,000</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Sq ft sunlit hall</p>
            </div>
            <div>
              <p className="tabular-nums-mono font-display text-3xl font-medium text-[var(--ink)]">
                {state.spaces[1]?.currentAthletes ?? 5}/{state.spaces[1]?.capacity ?? 16}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">Conditioning live</p>
            </div>
            <div>
              <p className="tabular-nums-mono font-display text-3xl font-medium text-[var(--ink)]">
                {state.spaces[2]?.currentAthletes ?? 3}/{state.spaces[2]?.capacity ?? 12}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">Recovery live</p>
            </div>
          </div>
        </div>
      </div>

      {/* WARM EDITORIAL HEADER */}
      <header className="ka-nav no-print fixed inset-x-0 top-0 z-20 flex items-center border-b border-[var(--line)]/70 bg-[var(--bg)]/78 backdrop-blur-md">
        <button
          type="button"
          onClick={() => jumpToT(0)}
          className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap"
        >
          <span className="font-display flex size-8 items-center justify-center rounded-full border border-[var(--ink)]/20 bg-[var(--surface)] text-lg font-medium text-[var(--ink)]">
            K
          </span>
          <span className="ka-logo font-semibold uppercase tracking-[0.18em] text-[var(--ink)]">
            Kaldor <span className="text-[var(--accent)]">Athletic</span>
          </span>
        </button>

        <nav className="ml-10 hidden items-center gap-7 text-sm text-[var(--ink-muted)] lg:flex" aria-label="Primary">
          <button type="button" onClick={() => jumpToT(0)} className="cursor-pointer hover:text-[var(--ink)]">
            Hall
          </button>
          <button
            type="button"
            onClick={() => jumpToT(3.3)}
            className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--ink)]"
          >
            Spaces <ChevronDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenCoach}
            data-testid="nav-coach-btn"
            className="cursor-pointer hover:text-[var(--ink)]"
          >
            Coaches
          </button>
          <button
            type="button"
            onClick={() => jumpToT(6.95)}
            className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--ink)]"
          >
            Membership <ChevronDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenPlans("import")}
            data-testid="open-csv-pilot-btn"
            className="cursor-pointer hover:text-[var(--accent)]"
          >
            Pilot
          </button>
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <FloorStatusPill onClick={onOpenOps} />

          <button
            type="button"
            onClick={onOpenPass}
            data-testid="open-pass-btn"
            className="hidden cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-alt)] md:inline-flex"
          >
            Pass
          </button>

          <button
            type="button"
            onClick={onOpenOps}
            data-testid="open-ops-btn"
            className="hidden cursor-pointer px-2 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] md:inline-flex"
          >
            Desk
          </button>

          <button
            type="button"
            onClick={() => setSearchHint((v) => !v)}
            aria-label="Quick navigation"
            className="hidden size-9 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]/80 text-[var(--ink)] hover:border-[var(--accent)] md:inline-flex"
          >
            <Search className="size-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenTrial()}
            data-testid="open-trial-btn"
            className="ka-trial-pill cursor-pointer whitespace-nowrap rounded-full bg-[var(--ink)] font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            <span className="hidden min-[440px]:inline">Book Trial</span>
            <span className="min-[440px]:hidden">Trial</span>
          </button>
        </div>
      </header>

      {/* Scroll Progress Hairline */}
      <div className="no-print fixed inset-x-0 top-[66px] z-20 h-[2px] bg-[var(--line)]/40 md:top-[76px]">
        <div
          ref={progressRef}
          className="h-full origin-left bg-[var(--accent)]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Quick Command Menu */}
      {searchHint ? (
        <div className="ka-glass no-print fixed right-7 top-20 z-30 flex w-72 flex-col gap-1 p-2.5 text-xs" role="menu">
          <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
            Jump to view
          </p>
          {[
            { label: "Daily Desk (Floor + QR Gate)", fn: onOpenOps },
            { label: "Member Pass (Rotating QR)", fn: onOpenPass },
            { label: "Coach Studio (-1 PT + Macros)", fn: onOpenCoach },
            { label: "Billing, Plans & GST", fn: () => onOpenPlans("billing") },
            { label: "14-Day Pilot · CSV Check", fn: () => onOpenPlans("import") },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setSearchHint(false);
                item.fn();
              }}
              className="cursor-pointer rounded-xl px-3 py-2 text-left text-[var(--ink)] hover:bg-[var(--surface-alt)]"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* HERO SKEWED HEADLINE */}
      <div ref={heroRef} className="ka-hero no-print pointer-events-none fixed z-10 origin-bottom-left">
        <h1
          className="ka-hero-h1 font-display font-medium leading-[0.94] tracking-tight text-[var(--ink)]"
          style={{
            transform: "perspective(1400px) rotateY(10deg) rotateZ(-1.5deg)",
            transformOrigin: "0 100%",
            textShadow: "0 6px 36px rgba(246,243,238,0.85)",
          }}
        >
          Built for <span className="italic text-[var(--accent)]">quiet</span>
          <br />
          strength.
        </h1>
        <p
          className="mt-3 max-w-[min(28rem,calc(100vw-40px))] text-xs text-[var(--ink-muted)] sm:text-sm"
          data-testid="hero-floor-note"
        >
          Scroll to walk every room · {floor.note}
        </p>
      </div>

      {/* FINALE OVERVIEW SLIDES (uses our animated kaldor-walkthrough.gif!) */}
      <div
        id="over"
        className="no-print pointer-events-none fixed left-1/2 top-1/2 z-10 w-[min(860px,92vw)] -translate-x-1/2 -translate-y-1/2 text-center"
        style={{ height: 420 }}
      >
        <div
          ref={s1Ref}
          className="ka-glass absolute inset-x-0 top-1/2 mx-auto max-w-2xl px-7 py-10 sm:px-12 sm:py-12"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[var(--accent)]">
            Kaldor Athletic · Gandhinagar
          </p>
          <h2 className="font-display mt-3 text-5xl font-medium leading-[0.95] text-[var(--ink)] sm:text-7xl">
            Train in <span className="italic text-[var(--accent)]">daylight</span>.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm text-[var(--ink-muted)]">
            Capped membership, calibrated platforms, rotating QR access, and calm recovery suites.
          </p>
          <button
            type="button"
            onClick={() => onOpenTrial()}
            className="mt-7 cursor-pointer rounded-full bg-[var(--ink)] px-8 py-3.5 text-sm font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            Book a Trial Pass
          </button>
        </div>

        <div
          ref={s2Ref}
          className="ka-glass absolute inset-x-0 top-1/2 mx-auto max-w-2xl px-6 py-8 sm:px-10 sm:py-10"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          {/* Our own generated animated Kaldor walkthrough GIF! */}
          <div className="mx-auto mb-5 w-full max-w-[360px] overflow-hidden rounded-2xl border border-[var(--line)] shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/kaldor-walkthrough.gif"
              alt="Animated Kaldor Athletic room-by-room walkthrough preview"
              className="aspect-video w-full object-cover"
            />
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--brass)]">
            14-Day Migration Pilot · Zero Downtime
          </p>
          <h2 className="font-display mt-1.5 text-4xl font-medium text-[var(--ink)] sm:text-5xl">
            Book a Custom Launch
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenTrial("14-Day Launch Pilot")}
              className="cursor-pointer rounded-full bg-[var(--ink)] px-7 py-3 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--accent)]"
            >
              Start Free Pilot
            </button>
            <button
              type="button"
              onClick={() => onOpenPlans("import")}
              className="cursor-pointer rounded-full border border-[var(--ink)]/30 bg-[var(--surface)] px-6 py-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Run CSV Import Check
            </button>
          </div>
        </div>
      </div>

      {/* ARROWS */}
      <div ref={arrowsRef} className="no-print pointer-events-none fixed inset-0 z-10" style={{ opacity: 0 }}>
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => {
            slideManualRef.current = 0;
          }}
          className="fixed left-4 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]/88 text-[var(--ink)] shadow-md backdrop-blur-sm hover:border-[var(--accent)] sm:left-7"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => {
            slideManualRef.current = 1;
          }}
          className="fixed right-4 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]/88 text-[var(--ink)] shadow-md backdrop-blur-sm hover:border-[var(--accent)] sm:right-7"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* INDICATOR DOTS */}
      <div
        ref={dotsRef}
        className="no-print fixed bottom-20 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 md:bottom-8"
        style={{ opacity: 0 }}
      >
        <button
          ref={dot0Ref}
          type="button"
          aria-label="Overview slide 1"
          onClick={() => {
            slideManualRef.current = 0;
          }}
          className="h-1 cursor-pointer rounded-full transition-all duration-300"
          style={{ width: 34, background: "#C25E2E" }}
        />
        <button
          ref={dot1Ref}
          type="button"
          aria-label="Overview slide 2"
          onClick={() => {
            slideManualRef.current = 1;
          }}
          className="h-1 cursor-pointer rounded-full transition-all duration-300"
          style={{ width: 12, background: "rgba(30,27,24,0.28)" }}
        />
      </div>

      {/* Bottom-right Active Stop Pill + Terracotta Next-Stop Circle */}
      <div className="no-print fixed bottom-6 right-6 z-20 hidden items-center gap-3 md:flex">
        <span className="rounded-full border border-[var(--line)] bg-[var(--surface)]/85 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] backdrop-blur-md">
          {activeStopLabel}
        </span>
        <button
          type="button"
          onClick={cycleNextStop}
          title="Next room"
          aria-label="Next room"
          className="size-9 cursor-pointer rounded-full bg-[var(--accent)] shadow-lg transition-transform hover:scale-110"
        />
      </div>

      {/* 900vh SCROLL TRACK */}
      <div id="track" className="relative h-[900vh] w-full" aria-hidden="true" />
    </div>
  );
}
