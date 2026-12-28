"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { FloorStatusPill } from "@/components/FloorStatusPill";
import { formatInr, useKaldor } from "@/lib/kaldor-store";

const KEYS: Array<[number, number]> = [
  [0, 0],
  [4.3, 3.62],
  [6.0, 3.95],
  [7.0, 4.3],
  [7.6, 4.45],
  [8.6, 5.96],
  [9.8, 6.12],
];

const ATH_POS = ["0 0", "100% 0", "0 100%", "100% 100%"];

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

function mapReelToFilm(T: number): number {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [t0, f0] = KEYS[i];
    const [t1, f1] = KEYS[i + 1];
    if (T <= t1) return mix(f0, f1, lin(T, t0, t1));
  }
  return KEYS[KEYS.length - 1][1];
}

function applyShow(el: HTMLElement | null, op: number, transform: string, blurPx = 0) {
  if (!el) return;
  const o = clamp(op);
  el.style.opacity = o.toFixed(4);
  el.style.visibility = o < 0.01 ? "hidden" : "visible";
  el.style.transform = transform;
  el.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : "none";
}

function createDecodeWorker(): Worker {
  const code = `
    importScripts("https://cdn.jsdelivr.net/npm/mp4box@0.5.2/dist/mp4box.all.min.js");
    self.onmessage = async (e) => {
      const { url } = e.data;
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        buf.fileStart = 0;

        const mp4 = MP4Box.createFile();
        let track = null;
        let samples = [];
        let fps = 25;

        mp4.onReady = (info) => {
          track = info.videoTracks[0];
          if (!track) { self.postMessage({ error: "No video track" }); return; }
          fps = track.nb_samples / (track.duration / track.timescale);
          mp4.setExtractionOptions(track.id, null, { nbSamples: 1e6 });
          mp4.start();
        };

        mp4.onSamples = (_id, _user, list) => {
          samples.push(...list);
        };

        mp4.appendBuffer(buf);
        mp4.flush();

        if (!track || samples.length === 0) {
          self.postMessage({ error: "Empty track" });
          return;
        }

        const trak = mp4.getTrackById(track.id);
        let desc = null;
        for (const entry of trak.mdia.minf.stbl.stsd.entries) {
          const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
          if (box) {
            const ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN);
            box.write(ds);
            desc = new Uint8Array(ds.buffer, 8);
            break;
          }
        }

        const oc = new OffscreenCanvas(1280, 720);
        const ctx = oc.getContext("2d");
        const blobs = [];
        let decodedCount = 0;
        const total = samples.length;

        self.postMessage({ type: "meta", n: total, fps });

        const queue = [];
        const decoder = new VideoDecoder({
          output: (frame) => {
            const idx = decodedCount++;
            ctx.drawImage(frame, 0, 0, 1280, 720);
            frame.close();
            queue.push(
              oc.convertToBlob({ type: "image/jpeg", quality: 0.86 }).then((blob) => {
                self.postMessage({ type: "frame", i: idx, blob });
              })
            );
          },
          error: () => {},
        });

        decoder.configure({
          codec: track.codec.startsWith("avc1") ? track.codec : "avc1.42E01E",
          codedWidth: track.video.width,
          codedHeight: track.video.height,
          description: desc || undefined,
        });

        for (const s of samples) {
          decoder.decode(
            new EncodedVideoChunk({
              type: s.is_sync ? "key" : "delta",
              timestamp: (s.cts * 1e6) / s.timescale,
              duration: (s.duration * 1e6) / s.timescale,
              data: s.data,
            })
          );
        }

        await decoder.flush();
        await Promise.all(queue);
        decoder.close();
        self.postMessage({ type: "done" });
      } catch (err) {
        self.postMessage({ error: String(err) });
      }
    };
  `;
  const blob = new Blob([code], { type: "application/javascript" });
  return new Worker(URL.createObjectURL(blob));
}

export interface CopperlineFlythroughProps {
  onOpenTrial: (planName?: string) => void;
  onOpenPass: () => void;
  onOpenOps: () => void;
  onOpenCoach: () => void;
  onOpenPlans: (tab?: "billing" | "plans" | "import") => void;
}

export function CopperlineFlythrough({
  onOpenTrial,
  onOpenPass,
  onOpenOps,
  onOpenCoach,
  onOpenPlans,
}: CopperlineFlythroughProps) {
  const { state, floor } = useKaldor();

  const plateRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const signARef = useRef<HTMLDivElement>(null);
  const signBRef = useRef<HTMLDivElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const plansRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const heroRef = useRef<HTMLDivElement>(null);
  const s1Ref = useRef<HTMLDivElement>(null);
  const s2Ref = useRef<HTMLDivElement>(null);
  const arrowsRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  const dot0Ref = useRef<HTMLButtonElement>(null);
  const dot1Ref = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const slideManualRef = useRef<number | null>(null);
  const reelTimeRef = useRef<number>(0);

  const [zoneOpen, setZoneOpen] = useState(false);
  const [eliteLift, setEliteLift] = useState(false);
  const [decodePct, setDecodePct] = useState<number>(0);
  const [decodeDone, setDecodeDone] = useState(false);
  const [searchHint, setSearchHint] = useState(false);

  const jumpToT = (targetT: number) => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: (targetT / 9.8) * maxScroll, behavior: "smooth" });
  };

  const cycleNextStop = () => {
    const stops = [0, 4.9, 6.9, 9.2];
    const cur = reelTimeRef.current;
    const next = stops.find((st) => st > cur + 0.35) ?? 0;
    jumpToT(next);
  };

  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Frame cache & WebCodecs decoder
    const blobs: Array<Blob | null> = [];
    const bitmaps = new Map<number, ImageBitmap>();
    const pending = new Set<number>();
    let nFrames = 0;
    let fps = 25;
    let lastDrawKey = "";
    let firstDrawn = false;
    let lastDir = 1;
    let lastFrameIdx = 0;
    let worker: Worker | null = null;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") ?? null;

    const ensureBitmap = (idx: number) => {
      if (idx < 0 || idx >= nFrames || !blobs[idx] || bitmaps.has(idx) || pending.has(idx)) return;
      pending.add(idx);
      createImageBitmap(blobs[idx]!)
        .then((bm) => {
          pending.delete(idx);
          bitmaps.set(idx, bm);
          if (bitmaps.size > 36) {
            let farKey = -1;
            let farDist = -1;
            for (const k of bitmaps.keys()) {
              const d = Math.abs(k - lastFrameIdx);
              if (d > farDist) {
                farDist = d;
                farKey = k;
              }
            }
            if (farKey !== -1) {
              bitmaps.get(farKey)?.close();
              bitmaps.delete(farKey);
            }
          }
        })
        .catch(() => pending.delete(idx));
    };

    const canDecode =
      typeof window !== "undefined" &&
      "VideoDecoder" in window &&
      "OffscreenCanvas" in window &&
      "createImageBitmap" in window;

    if (canDecode) {
      worker = createDecodeWorker();
      let received = 0;
      worker.onmessage = (e) => {
        const msg = e.data;
        if (msg.type === "meta") {
          nFrames = msg.n;
          fps = msg.fps || 25;
        } else if (msg.type === "frame") {
          blobs[msg.i] = msg.blob;
          received += 1;
          if (msg.i < 6) ensureBitmap(msg.i);
          if (nFrames > 0) setDecodePct(Math.round((received / nFrames) * 100));
        } else if (msg.type === "done") {
          setDecodeDone(true);
          setDecodePct(100);
        }
      };
      worker.postMessage({ url: new URL("/media/film.mp4", window.location.href).href });
    } else {
      setDecodeDone(true);
    }

    let target = 0;
    let p = 0;
    let slideMix = 0;
    let rafId = 0;
    let lastTs = performance.now();

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      target = clamp(window.scrollY / maxScroll, 0, 1);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (reducedMotion) {
        p = target;
      } else {
        p += (target - p) * (1 - Math.exp(-dt * 7));
      }

      const T = p * 9.8;
      reelTimeRef.current = T;
      const filmTime = mapReelToFilm(T);

      // Draw blended decoded frames
      if (ctx && nFrames > 0) {
        const x = clamp(filmTime * fps, 0, Math.max(0, nFrames - 1.001));
        const i0 = Math.floor(x);
        const i1 = Math.min(nFrames - 1, i0 + 1);
        const alpha = x - i0;
        lastDir = i0 >= lastFrameIdx ? 1 : -1;
        lastFrameIdx = i0;

        for (let k = -2; k <= 6; k++) {
          ensureBitmap(i0 + k * lastDir);
        }

        const key = `${i0}:${alpha.toFixed(2)}`;
        const b0 = bitmaps.get(i0);
        if (b0 && key !== lastDrawKey) {
          ctx.globalAlpha = 1;
          ctx.drawImage(b0, 0, 0, 1280, 720);
          const b1 = bitmaps.get(i1);
          if (b1 && alpha > 0.01) {
            ctx.globalAlpha = alpha;
            ctx.drawImage(b1, 0, 0, 1280, 720);
          }
          ctx.globalAlpha = 1;
          lastDrawKey = key;
          if (!firstDrawn) {
            firstDrawn = true;
            if (canvas) canvas.style.opacity = "1";
            window.setTimeout(() => {
              if (plateRef.current) plateRef.current.style.opacity = "0";
            }, 420);
          }
        }
      }

      // Scene cover-fit transform (1600x900)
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

      // 7.1 Hanging Signs
      const turn = easeIO(lin(T, 2.8, 4.3));
      const placeSign = (
        el: HTMLElement | null,
        q: number,
        offX: number,
        offY: number,
        basePx: number,
        fadeIn: number
      ) => {
        if (!el) return;
        const s = 1 / Math.max(0.06, 1 - q);
        const sx = 800 + turn * 900 + offX * s;
        const sy = 455 + offY * s;
        const blur = Math.max(0, s - 2.6) * 1.6;
        const op = clamp(fadeIn) * (1 - lin(s, 5.5, 9));
        el.style.fontSize = `${basePx}px`;
        applyShow(el, op, `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(${s})`, blur / s);
      };

      placeSign(signARef.current, easeIn(lin(T, 0, 1.65)) * 0.93, 0, -70, 34, 1);
      placeSign(
        signBRef.current,
        mix(-1.4, 0.93, easeIn(lin(T, 1.5, 3.4))),
        0,
        -60,
        30,
        lin(T, 1.5, 1.9)
      );

      // 6. Hero headline fades gracefully as you enter the fly-through
      const heroOut = easeIn(lin(T, 0.4, 1.5));
      if (heroRef.current) {
        heroRef.current.style.opacity = String(1 - heroOut);
        heroRef.current.style.visibility = heroOut > 0.98 ? "hidden" : "visible";
      }

      // 7.2 Wall slogan "EVERY REP."
      const wIn = easeOut(lin(T, 3.3, 4.2));
      const wOut = easeIn(lin(T, 6.0, 6.6));
      const wallW = wallRef.current?.offsetWidth || 320;
      applyShow(
        wallRef.current,
        wIn * (1 - wOut) * 0.92,
        `translate(${fx(1040, wallW) - wOut * 420 + (1 - wIn) * 260}px, 175px) perspective(900px) rotateY(-10deg)`,
        (1 - wIn) * 6 + wOut * 8
      );

      // 7.3 Glass Zone Card
      const zIn = easeOut(lin(T, 3.95, 4.3));
      const zOut = lin(T, 5.95, 6.3);
      const zOp = zIn * (1 - zOut);
      if (zoneRef.current) {
        zoneRef.current.style.pointerEvents = zOp > 0.5 ? "auto" : "none";
      }
      applyShow(
        zoneRef.current,
        zOp,
        `translate(${fx(170, 330) - zOut * 160}px, ${narrow ? 390 : 330}px) perspective(1000px) rotateY(16deg) scale(${0.94 + 0.06 * zIn})`,
        (1 - zIn) * 10 + zOut * 12
      );

      // 7.4 Membership Cards receding fan
      const pOut = easeIn(lin(T, 7.35, 7.95));
      const pw = tight ? 440 : 692;
      const pfit = Math.min(1, (VW - 100) / pw);
      if (plansRef.current) {
        plansRef.current.style.transformOrigin = "0 100%";
        plansRef.current.style.transform = `translate(${fx(250, pw * pfit, 20) - pOut * 40}px, ${250 + pOut * 60 + (1 - pfit) * 120}px) scale(${pfit * (1 - pOut * 0.45)})`;
        plansRef.current.style.pointerEvents = T > 6.4 && T < 7.4 ? "auto" : "none";
        plansRef.current.style.visibility = T > 5.8 && T < 8.1 ? "visible" : "hidden";
      }
      if (T <= 6.4 || T >= 7.4) {
        setEliteLift(false);
      }

      const t0s = [6.15, 6.35, 6.75];
      const scales = [0.78, 0.89, 1];
      t0s.forEach((t0, i) => {
        const k = easeOut(lin(T, t0, t0 + 0.3));
        const cardOp = k * (1 - lin(T, 7.6, 7.95));
        const cardEl = cardRefs.current[i];
        if (cardEl) {
          cardEl.style.marginRight = tight ? "-150px" : "-14px";
          if (i === 1 && tight) cardEl.style.zIndex = "1";
          else if (i === 2) cardEl.style.zIndex = "2";
          else cardEl.style.zIndex = "0";
          cardEl.style.background = tight
            ? "linear-gradient(160deg, rgba(46, 23, 10, 0.92), rgba(18, 9, 4, 0.96))"
            : "";
          applyShow(
            cardEl,
            cardOp,
            `perspective(1200px) rotateY(-16deg) translateY(${(1 - k) * 30}px) scale(${scales[i]})`,
            (1 - k) * 12
          );
        }
      });

      // 8. Overview Slides
      const oIn = easeOut(lin(T, 7.7, 8.1));
      const autoSlide = lin(T, 8.85, 9.3);
      if (T < 8.8) slideManualRef.current = null;
      const goal = slideManualRef.current === null ? autoSlide : slideManualRef.current;
      slideMix += (goal - slideMix) * (slideManualRef.current === null ? 1 : 0.12);
      const sm = slideMix;

      applyShow(s1Ref.current, oIn * (1 - sm), `translateY(-50%) scale(${1.25 - 0.25 * oIn})`, (1 - oIn) * 14 + sm * 10);
      applyShow(s2Ref.current, oIn * sm, "translateY(-50%)", (1 - sm) * 10);

      if (s1Ref.current) s1Ref.current.style.pointerEvents = oIn * (1 - sm) > 0.5 ? "auto" : "none";
      if (s2Ref.current) s2Ref.current.style.pointerEvents = oIn * sm > 0.5 ? "auto" : "none";
      if (arrowsRef.current) {
        const ao = lin(T, 8.75, 9.0);
        arrowsRef.current.style.opacity = ao.toFixed(3);
        arrowsRef.current.style.pointerEvents = ao > 0.4 ? "auto" : "none";
      }
      if (dotsRef.current) {
        dotsRef.current.style.opacity = oIn.toFixed(3);
      }
      if (dot0Ref.current && dot1Ref.current) {
        const active2 = sm >= 0.5;
        dot0Ref.current.style.width = active2 ? "calc(10 * var(--u))" : "calc(30 * var(--u))";
        dot0Ref.current.style.background = active2 ? "rgba(255,255,255,0.4)" : "#ffffff";
        dot1Ref.current.style.width = active2 ? "calc(30 * var(--u))" : "calc(10 * var(--u))";
        dot1Ref.current.style.background = active2 ? "#ffffff" : "rgba(255,255,255,0.4)";
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      worker?.terminate();
      bitmaps.forEach((bm) => bm.close());
      bitmaps.clear();
    };
  }, []);

  const displayPlans = state.plans.slice(0, 3);
  const eliteIdx = Math.max(0, displayPlans.length - 1);

  return (
    <div id="top" className="relative bg-[var(--stage)] text-white">
      {/* PINNED FULL-SCREEN STAGE */}
      <div className="no-print fixed inset-0 overflow-hidden bg-[var(--stage)]">
        {/* Poster Plate */}
        <div
          ref={plateRef}
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-cover bg-center transition-opacity duration-500"
          style={{
            width: "calc(1600 * var(--s))",
            height: "calc(900 * var(--s))",
            backgroundImage: "url('/media/plate.webp')",
          }}
        />

        {/* Decoded Scrub Film Canvas */}
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-400"
          style={{
            width: "calc(1600 * var(--s))",
            height: "calc(900 * var(--s))",
            opacity: 0,
          }}
        />

        {/* Top & Bottom Vignettes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,5,2,0.58) 0%, transparent 18%), linear-gradient(0deg, rgba(10,5,2,0.52) 0%, transparent 32%)",
          }}
        />

        {/* Subtle decode progress pill while buffering frames */}
        {!decodeDone && decodePct > 0 && decodePct < 100 ? (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[rgba(232,180,138,0.28)] bg-[#150B04]/75 px-3 py-1 font-mono text-[10px] tracking-widest text-[var(--apricot)] backdrop-blur-md">
            BUFFERING FILM · {decodePct}%
          </div>
        ) : null}

        {/* 1600x900 SCENE LAYER (lines up with film pixels!) */}
        <div
          ref={sceneRef}
          className="pointer-events-none absolute left-1/2 top-1/2 origin-top-left"
          style={{ width: 1600, height: 900 }}
        >
          {/* Sign A */}
          <div
            ref={signARef}
            className="font-display absolute left-0 top-0 whitespace-nowrap text-center font-bold uppercase text-white"
            style={{ textShadow: "0 4px 28px rgba(0,0,0,0.45)" }}
          >
            Copperline
            <small className="mt-[0.25em] block text-[0.34em] font-semibold tracking-[0.34em] opacity-90">
              Performance
            </small>
          </div>

          {/* Sign B */}
          <div
            ref={signBRef}
            className="font-display absolute left-0 top-0 whitespace-nowrap text-center font-bold uppercase leading-[1.04] text-white"
            style={{ textShadow: "0 4px 28px rgba(0,0,0,0.45)", opacity: 0 }}
          >
            Earn
            <br />
            every rep.
          </div>

          {/* Wall Slogan */}
          <div
            ref={wallRef}
            className="font-display absolute left-0 top-0 whitespace-nowrap font-extrabold uppercase leading-[0.9] text-white/88"
            style={{ fontSize: 78, opacity: 0, textShadow: "0 6px 36px rgba(0,0,0,0.5)" }}
          >
            Every
            <br />
            rep.
          </div>

          {/* Glass Zone Card */}
          <div
            ref={zoneRef}
            onMouseEnter={() => setZoneOpen(true)}
            onMouseLeave={() => setZoneOpen(false)}
            onClick={() => setZoneOpen((v) => !v)}
            data-testid="flythrough-zone-card"
            className={`cl-glass cl-zone absolute left-0 top-0 w-[330px] origin-left px-[26px] pb-[24px] pt-[26px] text-white ${
              zoneOpen ? "open" : ""
            }`}
            style={{ opacity: 0 }}
          >
            <h3 className="font-display text-[30px] font-extrabold uppercase leading-[1.02]">
              Strength
              <br />
              Zone
            </h3>
            <p className="mt-2.5 text-[14px] leading-[1.45] text-white/78">
              Racks, platforms and certified coaches on the floor every hour.{" "}
              <span className="tabular-nums-mono text-[var(--apricot)]">
                {state.spaces[0]?.currentAthletes ?? 7}/{state.spaces[0]?.capacity ?? 18} live.
              </span>
            </p>
            <div className="cl-zone-more">
              <div>
                <p className="pt-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--apricot)]">
                  Start a Program
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  jumpToT(6.9);
                }}
                className="h-[38px] cursor-pointer rounded-full bg-[var(--apricot)] px-[18px] text-[14px] font-semibold text-[#2a1406] transition-transform hover:scale-105"
              >
                Explore
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCoach();
                }}
                className="cl-zone-coach h-[38px] cursor-pointer whitespace-nowrap rounded-full border border-white/70 bg-transparent px-[16px] text-[13px] font-semibold text-white hover:border-[var(--apricot)] hover:text-[var(--apricot)]"
              >
                Book a Coach
              </button>
            </div>
          </div>

          {/* Membership Cards Fan (Synced LIVE to state.plans!) */}
          <div
            ref={plansRef}
            id="plans"
            className="absolute left-0 top-0 flex items-end gap-0"
            style={{ perspective: "1200px", visibility: "hidden" }}
          >
            {displayPlans.map((plan, idx) => {
              const isElite = idx === eliteIdx;
              const isMiddle = idx === 1;
              return (
                <div
                  key={plan.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  onMouseEnter={() => isElite && setEliteLift(true)}
                  onMouseLeave={() => isElite && setEliteLift(false)}
                  data-testid={`flythrough-plan-${plan.name.toLowerCase().replace(/\s+/g, "-")}`}
                  className={`cl-glass cl-plan relative w-[240px] shrink-0 origin-bottom px-[14px] pb-[16px] pt-[14px] transition-transform duration-500 ${
                    isElite && eliteLift ? "lift" : ""
                  }`}
                  style={{ opacity: 0, transitionTimingFunction: "var(--ease)" }}
                >
                  <div
                    className="h-[150px] w-full rounded-[10px] bg-no-repeat"
                    style={{
                      backgroundImage: "var(--ath)",
                      backgroundSize: "200% 200%",
                      backgroundPosition: ATH_POS[idx % 4],
                    }}
                  />
                  <div className="mt-3 flex items-baseline justify-between gap-1">
                    <h4 className="font-display text-[22px] font-extrabold uppercase text-white">
                      {plan.name}
                    </h4>
                    <span className="tabular-nums-mono text-[12px] font-semibold text-[var(--apricot)]">
                      {formatInr(plan.priceInr)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--apricot)]">
                    {idx === 0
                      ? "Gym floor access"
                      : idx === 1
                        ? "Classes and gym"
                        : "Unlimited access"}
                  </p>
                  <p className="mt-1.5 min-h-[36px] text-[12.5px] leading-[1.45] text-white/75">
                    {plan.tagline}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenTrial(plan.name)}
                    className={`mt-3 h-[36px] w-full cursor-pointer rounded-full text-[13px] font-semibold transition-colors ${
                      isMiddle
                        ? "border border-white/75 bg-transparent text-white hover:bg-white/10"
                        : "bg-[var(--apricot)] text-[#2a1406] hover:bg-white"
                    }`}
                  >
                    {idx === 0 ? `Choose ${plan.name}` : "Start Free Trial"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* NAV (height 90u desktop, 70u small screens) */}
      <header
        ref={navRef}
        className="cl-nav no-print fixed inset-x-0 top-0 z-20 flex items-center"
      >
        {/* Copperline Wordmark */}
        <button
          type="button"
          onClick={() => jumpToT(0)}
          className="cl-logo font-display shrink-0 cursor-pointer text-left font-extrabold uppercase leading-[0.88] text-white"
        >
          Copperline
          <span className="block text-[var(--apricot)]">Gym</span>
        </button>

        {/* Desktop Editorial Links wired cleanly to stops & drawers */}
        <nav
          className="hidden items-center text-white min-[821px]:flex"
          style={{ marginLeft: "calc(56 * var(--u))", gap: "calc(34 * var(--u))" }}
          aria-label="Primary"
        >
          <button
            type="button"
            onClick={() => jumpToT(0)}
            className="cursor-pointer font-medium transition-colors hover:text-[var(--apricot)]"
            style={{ fontSize: "calc(17 * var(--u))" }}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => jumpToT(4.9)}
            className="inline-flex cursor-pointer items-center gap-1 font-medium transition-colors hover:text-[var(--apricot)]"
            style={{ fontSize: "calc(17 * var(--u))" }}
          >
            Zones <ChevronDown style={{ width: "calc(12 * var(--u))", height: "calc(12 * var(--u))" }} />
          </button>
          <button
            type="button"
            onClick={onOpenCoach}
            data-testid="nav-coach-btn"
            className="cursor-pointer font-medium transition-colors hover:text-[var(--apricot)]"
            style={{ fontSize: "calc(17 * var(--u))" }}
          >
            Coaches
          </button>
          <button
            type="button"
            onClick={() => jumpToT(6.9)}
            className="inline-flex cursor-pointer items-center gap-1 font-medium transition-colors hover:text-[var(--apricot)]"
            style={{ fontSize: "calc(17 * var(--u))" }}
          >
            Membership <ChevronDown style={{ width: "calc(12 * var(--u))", height: "calc(12 * var(--u))" }} />
          </button>
          <button
            type="button"
            onClick={() => onOpenPlans("import")}
            data-testid="open-csv-pilot-btn"
            className="cursor-pointer font-medium transition-colors hover:text-[var(--apricot)]"
            style={{ fontSize: "calc(17 * var(--u))" }}
          >
            Pilot
          </button>
        </nav>

        {/* Right Controls */}
        <div
          className="ml-auto flex items-center"
          style={{ gap: "calc(18 * var(--u))" }}
        >
          <FloorStatusPill onClick={onOpenOps} />

          <button
            type="button"
            onClick={onOpenPass}
            data-testid="open-pass-btn"
            className="hidden cursor-pointer font-medium text-white/90 transition-colors hover:text-[var(--apricot)] min-[821px]:inline-flex"
            style={{ fontSize: "calc(16 * var(--u))" }}
          >
            Pass
          </button>

          <button
            type="button"
            onClick={onOpenOps}
            data-testid="open-ops-btn"
            className="hidden cursor-pointer font-medium text-white/90 transition-colors hover:text-[var(--apricot)] min-[821px]:inline-flex"
            style={{ fontSize: "calc(16 * var(--u))" }}
          >
            Desk
          </button>

          <button
            type="button"
            onClick={() => setSearchHint((v) => !v)}
            aria-label="Quick navigation search"
            className="hidden cursor-pointer items-center justify-center text-white/90 hover:text-[var(--apricot)] min-[821px]:inline-flex"
          >
            <Search style={{ width: "calc(21 * var(--u))", height: "calc(21 * var(--u))" }} />
          </button>

          <button
            type="button"
            onClick={() => onOpenTrial()}
            data-testid="open-trial-btn"
            className="cl-trial-pill cursor-pointer whitespace-nowrap rounded-full bg-[var(--apricot)] font-semibold text-[#2a1406] transition-transform hover:scale-105"
          >
            <span className="hidden min-[440px]:inline">Start Free Trial</span>
            <span className="min-[440px]:hidden">Free Trial</span>
          </button>
        </div>
      </header>

      {/* Quick Command Search Palette */}
      {searchHint ? (
        <div
          className="cl-glass no-print fixed right-8 top-24 z-30 flex w-72 flex-col gap-1 p-2.5 text-xs text-white"
          role="menu"
        >
          <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--apricot)]">
            Jump to view
          </p>
          {[
            { label: "Daily Desk (Floor + QR Gate)", fn: onOpenOps },
            { label: "Member Pass (Rotating QR)", fn: onOpenPass },
            { label: "Coach Studio (-1 PT + Macros)", fn: onOpenCoach },
            { label: "Billing, Plans & GST", fn: () => onOpenPlans("billing") },
            { label: "14-Day Pilot · CSV Import Check", fn: () => onOpenPlans("import") },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setSearchHint(false);
                item.fn();
              }}
              className="cursor-pointer rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/10"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* HERO HEADLINE (bottom-left flat skewed type) */}
      <div
        ref={heroRef}
        className="cl-hero no-print pointer-events-none fixed z-10 origin-bottom-left"
      >
        <h1
          className="cl-hero-h1 font-display font-extrabold uppercase leading-[0.92] text-white"
          style={{
            transform: "perspective(1400px) rotateY(16deg) rotateZ(-3deg)",
            transformOrigin: "0 100%",
            textShadow: "0 8px 40px rgba(0,0,0,0.48)",
          }}
        >
          Stronger
          <br />
          Starts
          <br />
          Here.
        </h1>
        <p
          className="mt-3 max-w-[min(32rem,calc(100vw-36px))] text-xs text-white/82 sm:mt-4 sm:text-[calc(16*var(--u))]"
          data-testid="hero-floor-note"
        >
          Scroll to fly through · {floor.note}
        </p>
      </div>

      {/* OVERVIEW SLIDES (over the overhead cutaway) */}
      <div
        id="over"
        className="no-print pointer-events-none fixed left-1/2 top-1/2 z-10 text-center text-white"
        style={{
          width: "min(calc(1000 * var(--u)), 92vw)",
          height: "calc(360 * var(--u))",
          transform: "translate(-50%, -46%)",
        }}
      >
        <div
          ref={s1Ref}
          className="absolute inset-x-0 top-1/2"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <h2
            className="font-display font-extrabold uppercase leading-[0.94] text-white"
            style={{
              fontSize: "calc(88 * var(--u))",
              textShadow: "0 4px 30px rgba(0,0,0,0.48)",
            }}
          >
            Outwork
            <br />
            Yesterday.
          </h2>
          <button
            type="button"
            onClick={() => onOpenTrial()}
            className="cursor-pointer rounded-full border border-white/80 bg-[rgba(20,10,4,0.3)] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15"
            style={{
              height: "calc(48 * var(--u))",
              paddingLeft: "calc(28 * var(--u))",
              paddingRight: "calc(28 * var(--u))",
              fontSize: "calc(17 * var(--u))",
              marginTop: "calc(30 * var(--u))",
            }}
          >
            Start your free trial
          </button>
        </div>

        <div
          ref={s2Ref}
          className="absolute inset-x-0 top-1/2"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <p className="font-medium leading-snug text-white/90" style={{ fontSize: "calc(28 * var(--u))" }}>
            See every zone before
            <br />
            your very first visit.
          </p>
          <h2
            className="font-display font-extrabold uppercase leading-[0.96] text-white"
            style={{
              fontSize: "calc(62 * var(--u))",
              marginTop: "calc(16 * var(--u))",
              textShadow: "0 4px 30px rgba(0,0,0,0.48)",
            }}
          >
            Book a Free Tour
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenTrial("14-Day Launch Pilot")}
              className="cursor-pointer rounded-full bg-[var(--apricot)] font-semibold text-[#2a1406] transition-transform hover:scale-105"
              style={{
                height: "calc(48 * var(--u))",
                paddingLeft: "calc(28 * var(--u))",
                paddingRight: "calc(28 * var(--u))",
                fontSize: "calc(16 * var(--u))",
              }}
            >
              Start Free Trial
            </button>
            <button
              type="button"
              onClick={() => onOpenPlans("import")}
              className="cursor-pointer rounded-full border border-white/75 bg-[rgba(20,10,4,0.35)] font-semibold text-white backdrop-blur-sm hover:border-[var(--apricot)] hover:text-[var(--apricot)]"
              style={{
                height: "calc(48 * var(--u))",
                paddingLeft: "calc(24 * var(--u))",
                paddingRight: "calc(24 * var(--u))",
                fontSize: "calc(15 * var(--u))",
              }}
            >
              14-Day Pilot · CSV Check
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
          className="fixed top-1/2 flex -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/55 bg-[rgba(20,10,4,0.38)] text-white backdrop-blur-sm hover:border-[var(--apricot)]"
          style={{ left: "calc(30 * var(--u))", width: "calc(44 * var(--u))", height: "calc(44 * var(--u))" }}
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => {
            slideManualRef.current = 1;
          }}
          className="fixed top-1/2 flex -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/55 bg-[rgba(20,10,4,0.38)] text-white backdrop-blur-sm hover:border-[var(--apricot)]"
          style={{ right: "calc(30 * var(--u))", width: "calc(44 * var(--u))", height: "calc(44 * var(--u))" }}
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* INDICATOR DOTS */}
      <div
        ref={dotsRef}
        className="no-print fixed left-1/2 z-10 flex -translate-x-1/2 items-center"
        style={{ bottom: "calc(34 * var(--u))", gap: "calc(8 * var(--u))", opacity: 0 }}
      >
        <button
          ref={dot0Ref}
          type="button"
          aria-label="Slide 1"
          onClick={() => {
            slideManualRef.current = 0;
          }}
          className="h-[3px] cursor-pointer rounded-full transition-all duration-400"
          style={{ width: "calc(30 * var(--u))", background: "#fff" }}
        />
        <button
          ref={dot1Ref}
          type="button"
          aria-label="Slide 2"
          onClick={() => {
            slideManualRef.current = 1;
          }}
          className="h-[3px] cursor-pointer rounded-full transition-all duration-400"
          style={{ width: "calc(10 * var(--u))", background: "rgba(255,255,255,0.4)" }}
        />
      </div>

      {/* Bottom-right Apricot quick-stop circle (.dot) */}
      <button
        type="button"
        onClick={cycleNextStop}
        title="Next fly-through stop"
        aria-label="Next fly-through stop"
        className="no-print fixed z-20 hidden cursor-pointer rounded-full bg-[var(--apricot)] shadow-lg transition-transform hover:scale-110 min-[821px]:block"
        style={{
          right: "calc(26 * var(--u))",
          bottom: "calc(27 * var(--u))",
          width: "calc(32 * var(--u))",
          height: "calc(32 * var(--u))",
        }}
      />

      {/* 900vh SCROLL TRACK (the only thing that scrolls!) */}
      <div id="track" className="relative h-[900vh] w-full" aria-hidden="true" />
    </div>
  );
}
