"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dumbbell,
  FileSpreadsheet,
  LayoutGrid,
  QrCode,
  ReceiptIndianRupee,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { FloorStatusPill } from "@/components/FloorStatusPill";
import { InstallAppButton } from "@/components/InstallAppButton";
import { formatInr, useKaldor } from "@/lib/kaldor-store";

const PLAN_PHOTOS = [
  "/images/space-conditioning.jpg",
  "/images/space-recovery.jpg",
  "/images/space-coaching.jpg",
];

const STOPS = [
  { id: "hall", num: "01", label: "Hall", t: 0.0 },
  { id: "weights", num: "02", label: "Weights", t: 2.9 },
  { id: "ethos", num: "03", label: "Ethos", t: 4.95 },
  { id: "plans", num: "04", label: "Plans", t: 6.95 },
  { id: "pilot", num: "05", label: "Pilot", t: 9.45 },
] as const;

const ROOM_PREVIEWS = [
  { id: "conditioning", label: "Conditioning", image: "/images/space-conditioning.jpg", spaceIdx: 1 },
  { id: "recovery", label: "Recovery", image: "/images/space-recovery.jpg", spaceIdx: 2 },
  { id: "coaching", label: "Private Bays", image: "/images/space-coaching.jpg", spaceIdx: 3 },
] as const;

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

function applyLayer(el: HTMLElement | null, op: number, transform: string) {
  if (!el) return;
  const o = clamp(op);
  el.style.opacity = o.toFixed(3);
  el.style.visibility = o < 0.01 ? "hidden" : "visible";
  el.style.transform = transform;
}

const GOAL_FILTERS = [
  { id: "offpeak", label: "Midday quiet", note: "Best if you train between 11 am and 4 pm." },
  { id: "allaccess", label: "Full access", note: "Most members pick this for open hours and 2 PT sessions." },
  { id: "coaching", label: "With a coach", note: "Includes a private bay, locker, and 12 coaching credits." },
] as const;

const CROWD_SLOTS = [
  { label: "6a", pct: 68 },
  { label: "9a", pct: 46 },
  { label: "12p", pct: 24 },
  { label: "3p", pct: 30 },
  { label: "6p", pct: 84 },
  { label: "9p", pct: 36 },
] as const;

export interface KaldorWalkthroughProps {
  onOpenTrial: (planName?: string) => void;
  onOpenPass: () => void;
  onOpenOps: () => void;
  onOpenCoach: () => void;
  onOpenPlans: (tab?: "billing" | "plans" | "import") => void;
  onOpenCommand: () => void;
}

export function KaldorWalkthrough({
  onOpenTrial,
  onOpenPass,
  onOpenOps,
  onOpenCoach,
  onOpenPlans,
  onOpenCommand,
}: KaldorWalkthroughProps) {
  const { state, floor } = useKaldor();

  const bgHeroRef = useRef<HTMLDivElement>(null);
  const bgWeightsRef = useRef<HTMLDivElement>(null);
  const bgEthosRef = useRef<HTMLDivElement>(null);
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [ethosRoom, setEthosRoom] = useState<0 | 1 | 2>(0);
  const [goalIdx, setGoalIdx] = useState<0 | 1 | 2>(1);

  const jumpToT = (targetT: number) => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: (targetT / 9.8) * maxScroll, behavior: "smooth" });
  };

  const jumpToStopIdx = (idx: number) => {
    const safe = clamp(idx, 0, STOPS.length - 1);
    jumpToT(STOPS[safe].t);
  };

  const cycleNextStop = () => {
    const cur = reelTimeRef.current;
    const next = STOPS.find((st) => st.t > cur + 0.45);
    jumpToT(next ? next.t : 0);
  };

  // Keyboard navigation between rooms (only when no dialog/input is focused)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        jumpToStopIdx(activeIdx + 1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        jumpToStopIdx(activeIdx - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        jumpToStopIdx(0);
      } else if (e.key === "End") {
        e.preventDefault();
        jumpToStopIdx(STOPS.length - 1);
      } else if (e.key === "Escape" && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIdx, menuOpen]);

  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let target = 0;
    let p = 0;
    let prevP = 0;
    let slideMix = 0;
    let mx = 0;
    let my = 0;
    let smx = 0;
    let smy = 0;
    let rafId = 0;
    let lastTs = performance.now();
    let lastStop = 0;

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

      // Subtle living breathing motion when idle
      const breath = reducedMotion ? 0 : Math.sin(ts * 0.00055) * 0.012;
      const driftX = reducedMotion ? 0 : Math.sin(ts * 0.00032) * 8;
      const driftY = reducedMotion ? 0 : Math.cos(ts * 0.00027) * 5;

      if (reducedMotion) {
        p = target;
        smx = 0;
        smy = 0;
      } else {
        // Silky, responsive gimbal smoothing
        p += (target - p) * (1 - Math.exp(-dt * 9.5));
        smx += (mx - smx) * (1 - Math.exp(-dt * 5.2));
        smy += (my - smy) * (1 - Math.exp(-dt * 5.2));
      }

      const vel = clamp((p - prevP) / dt, -2.5, 2.5);
      prevP = p;
      const T = p * 9.8;
      reelTimeRef.current = T;

      const idx = T < 1.85 ? 0 : T < 4.05 ? 1 : T < 5.95 ? 2 : T < 7.65 ? 3 : 4;
      if (idx !== lastStop) {
        lastStop = idx;
        setActiveIdx(idx);
      }

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${clamp(p).toFixed(4)})`;
      }

      // GPU-composited pointer parallax + velocity lean + living breath
      const px = -smx * 20 + driftX;
      const py = -smy * 12 + driftY;

      const setPlate = (el: HTMLElement | null, op: number, sc: number, tx = 0, ty = 0) => {
        if (!el) return;
        const o = clamp(op);
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o < 0.008 ? "hidden" : "visible";
        el.style.transform = `translate3d(${(tx + px).toFixed(1)}px, ${(ty + py).toFixed(1)}px, 0) scale(${(sc + breath).toFixed(4)})`;
      };

      setPlate(bgHeroRef.current, 1 - lin(T, 1.7, 2.5), mix(1.03, 1.24, lin(T, 0, 2.5)), 0, mix(0, -16, lin(T, 0, 2.5)));
      setPlate(bgWeightsRef.current, lin(T, 1.7, 2.4) * (1 - lin(T, 3.85, 4.45)), mix(1.04, 1.18, lin(T, 1.7, 4.45)), mix(22, -14, lin(T, 1.7, 4.45)), 0);
      setPlate(bgEthosRef.current, lin(T, 3.85, 4.4) * (1 - lin(T, 5.75, 6.25)), mix(1.04, 1.14, lin(T, 3.85, 6.25)), mix(-16, 12, lin(T, 3.85, 6.25)), 0);
      setPlate(bgStudioRef.current, lin(T, 5.75, 6.25) * (1 - lin(T, 7.45, 7.95)), mix(1.04, 1.12, lin(T, 5.75, 7.95)), 0, mix(10, -8, lin(T, 5.75, 7.95)));
      setPlate(bgFinaleRef.current, lin(T, 7.4, 8.0), mix(1.2, 1.03, easeOut(lin(T, 7.4, 9.0))), 0, 0);

      // Cover-fit scene coordinates
      const iw = window.innerWidth;
      const ih = window.innerHeight;
      const S = Math.max(iw / 1600, ih / 900);
      const VW = iw / S;
      const VX0 = 800 - VW / 2;
      const narrow = VW < 760;
      const tight = VW < 560;
      const fx = (x: number, w: number, pad = 24) => Math.min(Math.max(x, VX0 + pad), VX0 + VW - w - pad);

      if (sceneRef.current) {
        sceneRef.current.style.transform = `translate3d(${-800 * S}px, ${-450 * S}px, 0) scale(${S})`;
      }

      // Hanging perspective signs (pure transform/opacity for 60fps!)
      const turn = easeIO(lin(T, 1.85, 3.1));
      const placeSign = (el: HTMLElement | null, q: number, offX: number, offY: number, basePx: number, fadeIn: number) => {
        if (!el) return;
        const sc = 1 / Math.max(0.08, 1 - q);
        const sx = 800 + turn * 720 + offX * sc;
        const sy = 445 + offY * sc;
        const op = clamp(fadeIn) * (1 - lin(sc, 4.4, 7.4));
        el.style.fontSize = `${basePx}px`;
        applyLayer(el, op, `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)})`);
      };

      placeSign(signARef.current, easeIn(lin(T, 0, 1.45)) * 0.9, 0, narrow ? -175 : -56, narrow ? 28 : 38, 1);
      placeSign(signBRef.current, mix(-1.2, 0.88, easeIn(lin(T, 1.5, 2.95))), 0, -50, 34, lin(T, 1.5, 1.85));

      // Hero headline
      const heroOut = easeIn(lin(T, 0.45, 1.4));
      if (heroRef.current) {
        heroRef.current.style.opacity = String(1 - heroOut);
        heroRef.current.style.visibility = heroOut > 0.98 ? "hidden" : "visible";
        heroRef.current.style.transform = `translate3d(${(smx * 6).toFixed(1)}px, ${(-heroOut * 30).toFixed(1)}px, 0)`;
      }

      // Stop 2: Wall slogan + Strength Zone frosted card (dynamic pointer tilt!)
      const wIn = easeOut(lin(T, 2.15, 2.75));
      const wOut = easeIn(lin(T, 3.85, 4.25));
      const wallW = wallRef.current?.offsetWidth || 320;
      applyLayer(
        wallRef.current,
        wIn * (1 - wOut) * 0.95,
        `translate3d(${(fx(narrow ? 820 : 1020, wallW) - wOut * 220 + (1 - wIn) * 140).toFixed(1)}px, ${narrow ? 190 : 175}px, 0) perspective(900px) rotateY(${(-8 - smx * 3).toFixed(2)}deg)`
      );

      const zIn = easeOut(lin(T, 2.25, 2.75));
      const zOut = lin(T, 3.85, 4.2);
      const zOp = zIn * (1 - zOut);
      if (zoneRef.current) zoneRef.current.style.pointerEvents = zOp > 0.5 ? "auto" : "none";
      applyLayer(
        zoneRef.current,
        zOp,
        `translate3d(${(fx(155, 350) - zOut * 120).toFixed(1)}px, ${narrow ? 390 : 318}px, 0) perspective(1000px) rotateY(${(narrow ? 4 : 10) + smx * 3.5}deg) rotateX(${(-smy * 2.5).toFixed(2)}deg) scale(${(0.95 + 0.05 * zIn).toFixed(3)})`
      );

      // Stop 3: Interactive Ethos & Room Switcher Card
      const phIn = easeOut(lin(T, 4.15, 4.65));
      const phOut = easeIn(lin(T, 5.65, 6.05));
      const phOp = phIn * (1 - phOut);
      if (philRef.current) {
        philRef.current.style.pointerEvents = phOp > 0.5 ? "auto" : "none";
        applyLayer(
          philRef.current,
          phOp,
          `translate(-50%, -50%) translate3d(0, ${((1 - phIn) * 26 - phOut * 22).toFixed(1)}px, 0) perspective(1200px) rotateY(${(smx * 2.2).toFixed(2)}deg) rotateX(${(-smy * 1.8).toFixed(2)}deg) scale(${(0.96 + 0.04 * phIn).toFixed(3)})`
        );
      }

      // Stop 4: Receding 3D Membership Plans Fan
      const pOut = easeIn(lin(T, 7.45, 7.9));
      const pw = tight ? 440 : 760;
      const pfit = Math.min(1, (VW - 90) / pw);
      if (plansRef.current) {
        plansRef.current.style.transformOrigin = "0 100%";
        plansRef.current.style.transform = `translate3d(${(fx(narrow ? 185 : 370, pw * pfit, 20) - pOut * 30).toFixed(1)}px, ${(225 + pOut * 50 + (1 - pfit) * 90).toFixed(1)}px, 0) scale(${(pfit * (1 - pOut * 0.4)).toFixed(4)})`;
        plansRef.current.style.pointerEvents = T > 6.1 && T < 7.5 ? "auto" : "none";
        plansRef.current.style.visibility = T > 5.8 && T < 8.0 ? "visible" : "hidden";
      }
      if (T <= 6.1 || T >= 7.5) setEliteLift(false);

      const t0s = [5.95, 6.12, 6.3];
      const scales = [0.88, 0.94, 1];
      t0s.forEach((t0, i) => {
        const k = easeOut(lin(T, t0, t0 + 0.35));
        const cardOp = k * (1 - lin(T, 7.55, 7.9));
        const cardEl = cardRefs.current[i];
        if (cardEl) {
          cardEl.style.marginRight = tight ? "-128px" : "20px";
          cardEl.style.zIndex = i === 2 ? "3" : i === 1 ? "2" : "1";
          cardEl.style.background = tight
            ? "linear-gradient(160deg, rgba(252, 249, 243, 0.98), rgba(244, 239, 230, 0.98))"
            : "";
          applyLayer(
            cardEl,
            cardOp,
            `perspective(1200px) rotateY(${((tight ? -6 : -8) + smx * 2.6 + vel * 1.2).toFixed(2)}deg) rotateX(${(-smy * 2).toFixed(2)}deg) translate3d(0, ${((1 - k) * 26).toFixed(1)}px, 0) scale(${scales[i]})`
          );
        }
      });

      // Stop 5: Sunlit Overview Slides
      const oIn = easeOut(lin(T, 7.65, 8.05));
      const autoSlide = lin(T, 8.8, 9.2);
      if (T < 8.7) slideManualRef.current = null;
      const goal = slideManualRef.current === null ? autoSlide : slideManualRef.current;
      slideMix += (goal - slideMix) * (slideManualRef.current === null ? 1 : 0.14);
      const sm = slideMix;

      applyLayer(s1Ref.current, oIn * (1 - sm), `translateY(-50%) scale(${(1.08 - 0.08 * oIn).toFixed(3)})`);
      applyLayer(s2Ref.current, oIn * sm, `translateY(-50%) scale(${(0.96 + 0.04 * sm).toFixed(3)})`);
      if (s1Ref.current) s1Ref.current.style.pointerEvents = oIn * (1 - sm) > 0.5 ? "auto" : "none";
      if (s2Ref.current) s2Ref.current.style.pointerEvents = oIn * sm > 0.5 ? "auto" : "none";

      if (arrowsRef.current) {
        const ao = lin(T, 8.15, 8.5);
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
  const activeRoom = ROOM_PREVIEWS[ethosRoom];
  const activeRoomStats = state.spaces[activeRoom.spaceIdx];

  return (
    <div id="top" className="relative bg-[var(--bg)] text-[var(--ink)]">
      {/* PINNED SUNLIT 3D CAMERA STAGE */}
      <div className="no-print fixed inset-0 z-0 overflow-hidden bg-[var(--bg)]">
        <div
          ref={bgHeroRef}
          aria-hidden="true"
          className="absolute -inset-10 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/hero-gym.jpg')" }}
        />
        <div
          ref={bgWeightsRef}
          aria-hidden="true"
          className="absolute -inset-10 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/space-weights.jpg')", opacity: 0, visibility: "hidden" }}
        />
        <div
          ref={bgEthosRef}
          aria-hidden="true"
          className="absolute -inset-10 bg-cover bg-center transition-[background-image] duration-500 will-change-transform"
          style={{ backgroundImage: `url('${activeRoom.image}')`, opacity: 0, visibility: "hidden" }}
        />
        <div
          ref={bgStudioRef}
          aria-hidden="true"
          className="absolute -inset-10 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/philosophy-studio.jpg')", opacity: 0, visibility: "hidden" }}
        />
        <div
          ref={bgFinaleRef}
          aria-hidden="true"
          className="absolute -inset-10 bg-cover bg-center will-change-transform"
          style={{ backgroundImage: "url('/images/hero-gym.jpg')", opacity: 0, visibility: "hidden" }}
        />

        {/* Warm Sunlit Readability Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(246,243,238,0.72) 0%, rgba(246,243,238,0.12) 24%, rgba(246,243,238,0.34) 56%, rgba(246,243,238,0.92) 86%, rgba(246,243,238,0.96) 100%)",
          }}
        />

        {/* 1600x900 SCENE LAYER */}
        <div
          ref={sceneRef}
          className="pointer-events-none absolute left-1/2 top-1/2 origin-top-left will-change-transform"
          style={{ width: 1600, height: 900 }}
        >
          {/* Sign A */}
          <div
            ref={signARef}
            className="font-display absolute left-0 top-0 whitespace-nowrap rounded-2xl border border-[#191612]/12 bg-[#FCF9F3]/82 px-7 py-3 text-center font-medium text-[var(--ink)] backdrop-blur-md will-change-transform"
            style={{ boxShadow: "0 18px 40px rgba(25,22,18,0.12)" }}
          >
            Kaldor Athletic
            <small className="font-hand mt-0.5 block text-[0.52em] font-semibold tracking-normal text-[var(--accent)]">
              Gandhinagar
            </small>
          </div>

          {/* Sign B */}
          <div
            ref={signBRef}
            className="font-hand absolute left-0 top-0 whitespace-nowrap rounded-2xl border border-[#8F6A30]/28 bg-[#FDF9EC]/88 px-7 py-2.5 text-center font-semibold leading-[0.95] text-[var(--ink)] backdrop-blur-sm will-change-transform"
            style={{ opacity: 0, boxShadow: "0 16px 36px rgba(25,22,18,0.12)" }}
          >
            Leave the rush
            <br />
            outside.
          </div>

          {/* Wall Slogan */}
          <div
            ref={wallRef}
            className="font-display absolute left-0 top-0 whitespace-nowrap font-medium leading-[0.92] text-[#FCF9F3] will-change-transform"
            style={{ fontSize: 82, opacity: 0, textShadow: "0 10px 44px rgba(25,22,18,0.68)" }}
          >
            Move well.
            <br />
            Stay strong.
          </div>

          {/* Stop 2: Zone Card */}
          <div
            ref={zoneRef}
            onMouseEnter={() => setZoneOpen(true)}
            onMouseLeave={() => setZoneOpen(false)}
            onClick={() => setZoneOpen((v) => !v)}
            data-testid="walkthrough-zone-card"
            className={`ka-paper ka-zone absolute left-0 top-0 w-[356px] origin-left p-7 will-change-transform ${zoneOpen ? "open" : ""}`}
            style={{ opacity: 0 }}
          >
            <p className="font-hand text-2xl leading-none text-[var(--accent)]">
              Platform room
            </p>
            <h3 className="font-display mt-1.5 text-[36px] font-medium leading-[1.0] text-[var(--ink)]">
              Free weights
              <br />
              and lifting bays
            </h3>
            <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink-muted)]">
              Six oak Olympic platforms with calibrated plates and natural north light. Right now{" "}
              <span className="tabular-nums-mono font-semibold text-[var(--ok)]">
                {state.spaces[0]?.currentAthletes ?? 7} of {state.spaces[0]?.capacity ?? 18}
              </span>{" "}
              spots are taken.
            </p>
            <div className="ka-zone-more">
              <div>
                <p className="font-hand pt-3 text-xl text-[var(--brass)]">
                  Ask reception to reserve a rack with a coach
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  jumpToStopIdx(3);
                }}
                className="h-[40px] cursor-pointer rounded-full bg-[var(--ink)] px-5 text-[13px] font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
              >
                See memberships
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCoach();
                }}
                className="ka-zone-coach h-[40px] cursor-pointer whitespace-nowrap rounded-full border border-[var(--ink)]/30 bg-[var(--bg)] px-4 text-[13px] font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                Meet a coach
              </button>
            </div>
          </div>

          {/* Stop 4: Receding 3D Membership Plans Fan */}
          <div
            ref={plansRef}
            id="plans"
            className="absolute left-0 top-0 flex flex-col items-start gap-3 will-change-transform"
            style={{ perspective: "1200px", visibility: "hidden" }}
          >
            {/* Interactive Goal Matcher right above the 3D fan */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/92 p-1 shadow-md backdrop-blur-sm">
              {GOAL_FILTERS.map((g, i) => (
                <button
                  key={g.id}
                  type="button"
                  data-testid={`plan-goal-${g.id}`}
                  onClick={() => setGoalIdx(i as 0 | 1 | 2)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    goalIdx === i
                      ? "bg-[var(--ink)] text-[var(--surface)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {g.label}
                </button>
              ))}
              <span className="font-hand hidden px-3 text-lg leading-none text-[var(--accent)] sm:inline">
                {GOAL_FILTERS[goalIdx].note}
              </span>
            </div>

            <div className="flex items-end" style={{ perspective: "1200px" }}>
              {displayPlans.map((plan, idx) => {
                const isLast = idx === eliteIdx;
                const isRecommended = idx === goalIdx;
                return (
                  <div
                    key={plan.id}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    onMouseEnter={() => isLast && setEliteLift(true)}
                    onMouseLeave={() => isLast && setEliteLift(false)}
                    data-testid={`walkthrough-plan-${plan.name.toLowerCase().replace(/\s+/g, "-")}`}
                    className={`ka-paper ka-plan relative w-[248px] shrink-0 origin-bottom p-3.5 transition-all duration-300 will-change-transform ${
                      isLast && eliteLift ? "lift" : ""
                    } ${isRecommended ? "ring-2 ring-[var(--accent)]/60" : ""}`}
                    style={{ opacity: 0, transitionTimingFunction: "var(--ease)" }}
                  >
                    {isRecommended ? (
                      <span className="font-hand absolute -top-3.5 right-4 rounded-full border border-[var(--brass)]/35 bg-[#FDF9EC] px-2.5 py-0.5 text-base font-semibold leading-none text-[var(--accent)] shadow-sm">
                        good fit
                      </span>
                    ) : null}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={PLAN_PHOTOS[idx % PLAN_PHOTOS.length]}
                      alt={`${plan.name} training space`}
                      className="h-[146px] w-full rounded-[10px] object-cover"
                    />
                    <div className="mt-3 flex items-baseline justify-between gap-1">
                      <h4 className="font-display text-[26px] font-medium leading-none text-[var(--ink)]">
                        {plan.name}
                      </h4>
                      <span className="tabular-nums-mono text-[13px] font-semibold text-[var(--accent)]">
                        {formatInr(plan.priceInr)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--brass)]">
                      {plan.durationDays} days, {plan.ptCredits} coaching credits
                    </p>
                    <p className="mt-1.5 min-h-[36px] text-[12.5px] leading-snug text-[var(--ink-muted)]">
                      {plan.tagline}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenTrial(plan.name)}
                      className={`mt-3 h-[38px] w-full cursor-pointer rounded-full text-[13px] font-medium transition-colors ${
                        isRecommended
                          ? "bg-[var(--ink)] text-[var(--surface)] hover:bg-[var(--accent)]"
                          : "border border-[var(--ink)]/28 bg-transparent text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)]"
                      }`}
                    >
                      {isRecommended ? `Try ${plan.name}` : "Book trial"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Stop 3: Interactive Ethos + Live Room Preview Switcher + Typical Crowd Curve */}
        <div
          ref={philRef}
          className="ka-paper pointer-events-none fixed left-1/2 top-1/2 z-10 w-[min(660px,92vw)] p-5 text-center will-change-transform sm:p-8"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <p className="font-hand text-2xl leading-none text-[var(--accent)]">
            A quick look inside
          </p>
          <blockquote className="font-display mt-2 text-2xl font-normal leading-tight text-[var(--ink)] sm:text-[34px]">
            &ldquo;Good light, honest steel, and enough room that you never wait for a rack.&rdquo;
          </blockquote>
          <p className="font-hand mt-1.5 text-xl text-[var(--brass)]">— Arjun, founder</p>

          {/* 1-tap room switcher updates the full-screen sunlit room behind the card */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {ROOM_PREVIEWS.map((rm, idx) => {
              const sp = state.spaces[rm.spaceIdx];
              const active = ethosRoom === idx;
              return (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => setEthosRoom(idx as 0 | 1 | 2)}
                  data-testid={`ethos-room-${rm.id}`}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition-all ${
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)] shadow-sm"
                      : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--accent)]"
                  }`}
                >
                  {rm.label}{" "}
                  <span className="tabular-nums-mono opacity-80">
                    {sp?.currentAthletes ?? 0}/{sp?.capacity ?? 12}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Real typical day crowd rhythm so members pick their best hour */}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4 text-left sm:grid-cols-[1.25fr_1fr]">
            <div>
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                Typical weekday crowd (quietest 12 to 3 pm)
              </p>
              <div className="mt-2 flex h-12 items-end gap-2">
                {CROWD_SLOTS.map((sl) => (
                  <div key={sl.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div
                      className={`w-full rounded-t ${
                        sl.pct >= 65
                          ? "bg-[var(--accent)]/80"
                          : sl.pct <= 32
                            ? "bg-[var(--ok)]/75"
                            : "bg-[var(--brass)]/70"
                      }`}
                      style={{ height: `${Math.max(10, Math.round(sl.pct * 0.36))}px` }}
                    />
                    <span className="tabular-nums-mono text-[10px] text-[var(--ink-muted)]">
                      {sl.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-[var(--bg)] px-2 py-2">
                <p className="font-display text-2xl font-medium text-[var(--ink)]">420</p>
                <p className="text-[10.5px] text-[var(--ink-muted)]">Member cap</p>
              </div>
              <div className="rounded-xl bg-[var(--bg)] px-2 py-2">
                <p className="tabular-nums-mono font-display text-2xl font-medium text-[var(--accent)]">
                  {activeRoomStats?.currentAthletes ?? 0}/{activeRoomStats?.capacity ?? 12}
                </p>
                <p className="text-[10.5px] text-[var(--ink-muted)]">{activeRoom.label}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CLEAN EDITORIAL HEADER */}
      <header className="ka-nav no-print fixed inset-x-0 top-0 z-20 flex items-center border-b border-[var(--line)]/80 bg-[var(--bg)]/88 backdrop-blur-md">
        <button
          type="button"
          onClick={() => jumpToStopIdx(0)}
          className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap"
        >
          <span className="font-hand flex size-8 items-center justify-center rounded-full border border-[var(--ink)]/22 bg-[var(--surface)] text-2xl font-bold leading-none text-[var(--accent)]">
            K
          </span>
          <span className="ka-logo font-display font-medium tracking-tight text-[var(--ink)]">
            Kaldor <span className="text-[var(--ink-muted)]">Athletic</span>
          </span>
        </button>

        {/* Direct 1-click room navigation on desktop */}
        <nav className="ml-7 hidden items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)]/80 p-1 lg:flex" aria-label="Room stops">
          {STOPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => jumpToStopIdx(idx)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeIdx === idx
                  ? "bg-[var(--ink)] text-[var(--surface)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
          <FloorStatusPill onClick={onOpenOps} />

          <button
            type="button"
            onClick={onOpenCommand}
            data-testid="open-command-btn"
            aria-label="Quick jump (Ctrl+K)"
            title="Quick jump (Ctrl+K)"
            className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] xl:inline-flex"
          >
            <Search className="size-3.5" />
            <span>Jump</span>
            <kbd className="rounded bg-[var(--surface-alt)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-muted)]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            data-testid="open-all-tools-btn"
            aria-expanded={menuOpen}
            className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] md:inline-flex"
          >
            {menuOpen ? <X className="size-3.5" /> : <LayoutGrid className="size-3.5 text-[var(--accent)]" />}
            Tools
            <ChevronDown className={`size-3.5 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
          </button>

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
            onClick={() => onOpenTrial()}
            data-testid="open-trial-btn"
            className="ka-trial-pill cursor-pointer whitespace-nowrap rounded-full bg-[var(--ink)] font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            <span className="hidden min-[440px]:inline">Book trial</span>
            <span className="min-[440px]:hidden">Trial</span>
          </button>
        </div>
      </header>

      {/* Scroll Progress Hairline */}
      <div className="no-print fixed inset-x-0 top-[66px] z-20 h-[2.5px] bg-[var(--line)]/40 md:top-[76px]">
        <div
          ref={progressRef}
          className="h-full origin-left bg-[var(--accent)] will-change-transform"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Unified Quick-Access Tools Hub */}
      {menuOpen ? (
        <div
          className="ka-paper no-print fixed right-6 top-20 z-40 w-80 p-3 text-xs"
          role="menu"
          data-testid="tools-hub-menu"
        >
          <p className="font-hand px-2.5 pb-1.5 pt-0.5 text-xl leading-none text-[var(--accent)]">
            Every workspace in one place
          </p>
          <div className="flex flex-col gap-1">
            {[
              { label: "Daily Desk", sub: "Floor status, QR gate & audit log", icon: SlidersHorizontal, fn: onOpenOps, testId: "hub-desk" },
              { label: "Member Pass", sub: "Rotating QR, rest timer & macros", icon: QrCode, fn: onOpenPass, testId: "hub-pass" },
              { label: "Coach Studio", sub: "PT credits, sets & weekly split", icon: Dumbbell, fn: onOpenCoach, testId: "hub-coach" },
              { label: "Billing & Plans", sub: "UPI proofs, GST invoices & prices", icon: ReceiptIndianRupee, fn: () => onOpenPlans("billing"), testId: "hub-billing" },
              { label: "14-Day CSV Pilot", sub: "Check your roster file locally", icon: FileSpreadsheet, fn: () => onOpenPlans("import"), testId: "hub-csv" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  data-testid={item.testId}
                  onClick={() => {
                    setMenuOpen(false);
                    item.fn();
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-alt)]"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)]">
                    <Icon className="size-4" />
                  </span>
                  <span>
                    <strong className="block text-[12.5px] font-medium text-[var(--ink)]">{item.label}</strong>
                    <span className="text-[11px] text-[var(--ink-muted)]">{item.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 border-t border-[var(--line)] px-1 pt-2.5">
            <InstallAppButton variant="outline" className="w-full" />
          </div>
        </div>
      ) : null}

      {/* DESKTOP RIGHT-SIDE VERTICAL ROOM RAIL */}
      <aside
        aria-label="Scene navigation"
        className="no-print fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 md:flex"
      >
        {STOPS.map((st, idx) => {
          const active = activeIdx === idx;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => jumpToStopIdx(idx)}
              data-testid={`rail-stop-${st.id}`}
              className="group flex cursor-pointer items-center gap-2.5"
            >
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all ${
                  active
                    ? "bg-[var(--ink)] text-[var(--surface)] opacity-100"
                    : "bg-[var(--surface)]/90 text-[var(--ink-muted)] opacity-0 backdrop-blur-sm group-hover:opacity-100"
                }`}
              >
                {st.label}
              </span>
              <span
                className={`block rounded-full transition-all ${
                  active
                    ? "h-6 w-2 bg-[var(--accent)] shadow-sm"
                    : "size-2 bg-[var(--ink)]/28 group-hover:bg-[var(--accent)]"
                }`}
              />
            </button>
          );
        })}
      </aside>

      {/* HERO HEADLINE + HANDWRITTEN CHALKBOARD NOTE */}
      <div ref={heroRef} className="ka-hero no-print fixed z-10 origin-bottom-left will-change-transform">
        <p
          className="font-hand pointer-events-none mb-1 text-2xl font-semibold text-[var(--accent)] sm:text-3xl"
          style={{ textShadow: "0 1px 14px rgba(244,239,230,0.96), 0 0 24px rgba(244,239,230,0.9)" }}
        >
          Open 5:30 am to 10:30 pm
        </p>
        <h1
          className="ka-hero-h1 font-display pointer-events-none font-medium leading-[0.95] tracking-tight text-[var(--ink)]"
          style={{
            transformOrigin: "0 100%",
            textShadow: "0 6px 32px rgba(244,239,230,0.88)",
          }}
        >
          Quiet strength,
          <br />
          <span className="relative inline-block">
            built to last.
            <svg
              aria-hidden="true"
              viewBox="0 0 320 18"
              className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full text-[var(--accent)]"
              preserveAspectRatio="none"
            >
              <path
                d="M4 12 C 62 4, 152 15, 314 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h1>

        <div
          className="ka-note pointer-events-none mt-5 inline-block max-w-[min(25rem,calc(100vw-44px))] rounded-lg px-4 py-2.5"
          data-testid="hero-floor-note"
        >
          <p className="font-hand text-[22px] font-medium leading-tight text-[var(--ink)] sm:text-[24px]">
            {floor.note}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            Front desk note, updated live
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => jumpToStopIdx(1)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ink)] px-5 py-2.5 text-xs font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            Walk inside <ArrowDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => jumpToStopIdx(3)}
            className="cursor-pointer rounded-full border border-[var(--ink)]/28 bg-[var(--surface)]/86 px-4 py-2.5 text-xs font-medium text-[var(--ink)] backdrop-blur-sm hover:border-[var(--accent)]"
          >
            Memberships
          </button>
        </div>
      </div>

      {/* FINALE OVERVIEW SLIDES */}
      <div
        id="over"
        className="no-print pointer-events-none fixed left-1/2 top-1/2 z-10 w-[min(860px,92vw)] -translate-x-1/2 -translate-y-1/2 text-center"
        style={{ height: 420 }}
      >
        <div
          ref={s1Ref}
          className="ka-paper absolute inset-x-0 top-1/2 mx-auto max-w-2xl px-7 py-10 sm:px-12 sm:py-12"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <p className="font-hand text-2xl text-[var(--accent)]">
            Sector 11 Promenade, Gandhinagar
          </p>
          <h2 className="font-display mt-2 text-5xl font-medium leading-[0.96] text-[var(--ink)] sm:text-6xl">
            Come train in daylight.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm text-[var(--ink-muted)]">
            Membership is capped at 420 people. Calibrated platforms, rotating QR access, and cedar recovery suites.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenTrial()}
              className="cursor-pointer rounded-full bg-[var(--ink)] px-7 py-3 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--accent)]"
            >
              Book a trial pass
            </button>
            <button
              type="button"
              onClick={() => {
                slideManualRef.current = 1;
              }}
              className="cursor-pointer rounded-full border border-[var(--ink)]/25 bg-[var(--bg)] px-6 py-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)]"
            >
              Run this for your gym
            </button>
          </div>
        </div>

        <div
          ref={s2Ref}
          className="ka-paper absolute inset-x-0 top-1/2 mx-auto max-w-2xl px-6 py-8 sm:px-10 sm:py-10"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <div className="mx-auto mb-4 w-full max-w-[340px] overflow-hidden rounded-xl border border-[var(--line)] shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/kaldor-walkthrough.gif"
              alt="Kaldor Athletic room-by-room walkthrough preview"
              className="aspect-video w-full object-cover"
            />
          </div>
          <p className="font-hand text-2xl text-[var(--accent)]">
            14-day pilot, zero downtime
          </p>
          <h2 className="font-display mt-1 text-4xl font-medium text-[var(--ink)] sm:text-5xl">
            Launch under your brand
          </h2>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenTrial("14-Day Launch Pilot")}
              className="cursor-pointer rounded-full bg-[var(--ink)] px-7 py-3 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--accent)]"
            >
              Start free pilot
            </button>
            <button
              type="button"
              onClick={() => onOpenPlans("import")}
              className="cursor-pointer rounded-full border border-[var(--ink)]/28 bg-[var(--bg)] px-6 py-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Check your CSV file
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
          className="fixed right-4 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]/88 text-[var(--ink)] shadow-md backdrop-blur-sm hover:border-[var(--accent)] sm:right-16"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* INDICATOR DOTS */}
      <div
        ref={dotsRef}
        className="no-print fixed bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 md:bottom-8"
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

      {/* MOBILE QUICK-JUMP CHIPS (above bottom dock for 1-tap room switching!) */}
      <div className="no-scrollbar no-print fixed inset-x-0 bottom-[70px] z-20 flex justify-center px-3 md:hidden">
        <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-[var(--line)] bg-[var(--surface)]/88 p-1 shadow-md backdrop-blur-md">
          {STOPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => jumpToStopIdx(idx)}
              className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                activeIdx === idx
                  ? "bg-[var(--ink)] text-[var(--surface)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Prev / Next quick-step bar */}
      <div className="no-print fixed bottom-6 right-6 z-20 hidden items-center gap-2 md:flex">
        <button
          type="button"
          onClick={() => jumpToStopIdx(activeIdx - 1)}
          disabled={activeIdx === 0}
          aria-label="Previous room"
          className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]/88 text-[var(--ink)] backdrop-blur-md hover:border-[var(--accent)] disabled:opacity-35"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={cycleNextStop}
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-105"
        >
          <Compass className="size-3.5" />
          {activeIdx === STOPS.length - 1 ? "Back to Top" : `Next: ${STOPS[activeIdx + 1].label}`}
        </button>
      </div>

      {/* Compact 560vh smooth track (way snappier than 900vh!) */}
      <div id="track" className="pointer-events-none relative -z-10 h-[560vh] w-full" aria-hidden="true" />
    </div>
  );
}
