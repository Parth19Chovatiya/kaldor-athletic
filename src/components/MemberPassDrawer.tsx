"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Circle,
  Copy,
  FileText,
  Flame,
  PauseCircle,
  RefreshCw,
  Timer,
  Upload,
  Utensils,
} from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { InstallAppButton } from "@/components/InstallAppButton";
import { formatInr, mintDynamicQrToken, useKaldor } from "@/lib/kaldor-store";
import type { GstInvoice } from "@/types/kaldor";

type PassTab = "pass" | "training" | "billing";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MemberPassDrawer({
  open,
  onClose,
  onOpenInvoice,
}: {
  open: boolean;
  onClose: () => void;
  onOpenInvoice: (inv: GstInvoice) => void;
}) {
  const {
    state,
    floor,
    activeMember,
    activeProgram,
    setActiveMemberId,
    toggleTrainingItem,
    toggleDietItem,
    toggleWaitlist,
    submitPaymentProof,
    requestFreeze,
  } = useKaldor();

  const [tab, setTab] = useState<PassTab>("pass");
  const [qrState, setQrState] = useState<{ token: string; exp: number }>(() =>
    mintDynamicQrToken(activeMember)
  );
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [copiedToken, setCopiedToken] = useState(false);

  const [restSeconds, setRestSeconds] = useState(0);
  const [restTarget, setRestTarget] = useState(90);
  const [planId, setPlanId] = useState(state.plans[1]?.id ?? state.plans[0]?.id ?? "");
  const [utr, setUtr] = useState("");
  const [upiHandle, setUpiHandle] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [billingMsg, setBillingMsg] = useState<string | null>(null);
  const [freezeNote, setFreezeNote] = useState("");
  const [freezeMsg, setFreezeMsg] = useState<string | null>(null);

  const rotateToken = useCallback(() => {
    const next = mintDynamicQrToken(activeMember);
    setQrState(next);
    setNowSec(Math.floor(Date.now() / 1000));
    setCopiedToken(false);
  }, [activeMember]);

  useEffect(() => {
    if (!open) return;
    rotateToken();
  }, [open, activeMember.id, rotateToken]);

  useEffect(() => {
    if (!open) return;
    const interval = window.setInterval(() => {
      const current = Math.floor(Date.now() / 1000);
      setNowSec(current);
      if (current >= qrState.exp) {
        setQrState(mintDynamicQrToken(activeMember));
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, qrState.exp, activeMember]);

  useEffect(() => {
    if (restSeconds <= 0) return;
    const t = window.setTimeout(() => {
      setRestSeconds((s) => {
        const next = Math.max(0, s - 1);
        if (next === 0) {
          try {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = "sine";
              osc.frequency.setValueAtTime(528, ctx.currentTime);
              gain.gain.setValueAtTime(0.08, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.6);
            }
          } catch {
            // Audio autoplay blocked — silent visual finish is fine
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [restSeconds]);

  const ttlLeft = Math.max(0, qrState.exp - nowSec);
  const daysLeft = Math.max(
    0,
    Math.ceil((new Date(activeMember.validUntilIso).getTime() - Date.now()) / 86_400_000)
  );
  const memberInvoices = state.invoices.filter((i) => i.memberCode === activeMember.code);
  const estimatedKcal = useMemo(() => {
    const { protein, carbs, fats } = activeProgram.macros;
    return protein * 4 + carbs * 4 + fats * 9;
  }, [activeProgram.macros]);

  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(qrState.token);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      setCopiedToken(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProofUrl(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleUpiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!utr.trim()) return;
    const res = submitPaymentProof({ planId, utr, upiHandle, screenshotDataUrl: proofUrl });
    if (res.ok) {
      setUtr("");
      setUpiHandle("");
      setProofUrl(null);
      setBillingMsg("UPI proof submitted. Review and approve inside Ops.");
    } else {
      setBillingMsg(res.error ?? "Unable to submit proof.");
    }
  };

  const handleFreeze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!freezeNote.trim()) return;
    requestFreeze(freezeNote);
    setFreezeNote("");
    setFreezeMsg("Freeze request sent to club desk.");
  };

  const floorTone =
    floor.resolved === "full"
      ? "border-[var(--alert)]/30 bg-[var(--alert)]/8 text-[var(--alert)]"
      : floor.resolved === "busy"
        ? "border-[var(--warn)]/30 bg-[var(--warn)]/8 text-[var(--warn)]"
        : "border-[var(--ok)]/25 bg-[var(--ok)]/8 text-[var(--ok)]";

  const statusBadge =
    activeMember.status === "overdue"
      ? "border-[var(--alert)]/40 bg-[var(--alert)]/20 text-[#FFD9D6]"
      : activeMember.status === "frozen"
        ? "border-[var(--warn)]/40 bg-[var(--warn)]/20 text-[#FFE5BE]"
        : "border-[var(--surface)]/20 bg-[var(--surface)]/10 text-[var(--surface)]";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Member Pass"
      subtitle={`${activeMember.name} · ${activeMember.code}`}
      maxWidthClass="max-w-lg"
    >
      {/* Demo Member Preview Switcher */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/45 p-2">
        <span className="px-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
          Preview
        </span>
        {state.members.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveMemberId(m.id)}
            data-testid={`pass-member-${m.code}`}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              m.id === activeMember.id
                ? "bg-[var(--ink)] text-[var(--surface)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            }`}
          >
            {m.name.split(" ")[0]}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
        {([
          { id: "pass", label: "Pass" },
          { id: "training", label: "Today's Training" },
          { id: "billing", label: "Billing & Receipts" },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            data-testid={`pass-tab-${t.id}`}
            className={`flex-1 cursor-pointer rounded-full py-2 text-xs font-medium transition-colors ${
              tab === t.id
                ? "bg-[var(--ink)] text-[var(--surface)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "pass" ? (
        <div className="flex flex-col gap-5">
          {/* Brushed Espresso & Brass Dynamic Keycard */}
          <div className="rounded-3xl border border-[var(--line)] bg-[#1E1B18] p-6 text-[#FFFCF8] shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--brass)]">
                  Kaldor Athletic
                </p>
                <h3 className="font-display mt-1 text-3xl font-medium text-[#FFFCF8]">{activeMember.name}</h3>
                <p className="tabular-nums-mono text-xs text-white/70">
                  {activeMember.code} · {activeMember.planName}
                </p>
              </div>
              <span className={`rounded-full border px-3 py-1 text-[11px] font-medium capitalize ${statusBadge}`}>
                {activeMember.status}
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row">
              <div className="rounded-2xl bg-[#FFFCF8] p-3.5 shadow-md">
                <QRCodeSVG
                  value={qrState.token}
                  size={136}
                  bgColor="#FFFCF8"
                  fgColor="#1E1B18"
                  level="M"
                />
              </div>
              <div className="flex flex-1 flex-col gap-3 text-center sm:text-left">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-white/60">
                      Validity
                    </p>
                    <p className="tabular-nums-mono mt-0.5 text-xl font-medium text-white">{daysLeft}d</p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-white/60">
                      QR rotates in
                    </p>
                    <p
                      data-testid="pass-qr-countdown"
                      className="tabular-nums-mono mt-0.5 text-xl font-medium text-[var(--brass)]"
                    >
                      {formatMmSs(ttlLeft)}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/60">
                    Assigned time slot
                  </p>
                  <p className="mt-0.5 text-xs text-white/90">{activeMember.slot}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/90">
                    <Flame className="size-3 text-[var(--accent)]" />
                    <span className="tabular-nums-mono">{activeMember.complianceStreak}d</span> streak
                  </span>
                  <span className="tabular-nums-mono rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/90">
                    {activeMember.ptCreditsRemaining} PT left
                  </span>
                </div>
              </div>
            </div>

            {/* Dynamic Token Actions */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4">
              <p
                data-testid="pass-qr-token"
                className="tabular-nums-mono truncate text-[10px] text-white/65"
                title={qrState.token}
              >
                {qrState.token}
              </p>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyToken()}
                  data-testid="pass-copy-token"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/25 px-3 py-1 text-[11px] text-white transition-colors hover:bg-white/12"
                >
                  <Copy className="size-3" />
                  {copiedToken ? "Copied" : "Copy Token"}
                </button>
                <button
                  type="button"
                  onClick={rotateToken}
                  data-testid="pass-rotate-token"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/25 px-3 py-1 text-[11px] text-white transition-colors hover:bg-white/12"
                >
                  <RefreshCw className="size-3" />
                  Rotate
                </button>
              </div>
            </div>
          </div>

          {/* Live Floor Status Banner */}
          <div className={`rounded-2xl border p-4 ${floorTone}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Floor is {floor.label}</span>
              <span className="tabular-nums-mono text-xs">
                {floor.liveCount}/{floor.capacity} inside
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink)]">{floor.note}</p>

            {floor.resolved !== "quiet" ? (
              <button
                type="button"
                onClick={toggleWaitlist}
                className={`mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full py-2.5 text-xs font-medium transition-colors ${
                  state.waitlistSubscribed
                    ? "bg-[var(--ok)] text-[var(--surface)]"
                    : "bg-[var(--ink)] text-[var(--surface)] hover:bg-[var(--accent)]"
                }`}
              >
                <Bell className="size-3.5" />
                {state.waitlistSubscribed
                  ? "Alert active — we'll notify when Quiet"
                  : "Notify me when it clears"}
              </button>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/45 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-[var(--ink)]">Keep your pass on your home screen</p>
              <p className="text-[11px] text-[var(--ink-muted)]">Opens fullscreen with offline support.</p>
            </div>
            <InstallAppButton variant="dark" className="shrink-0" />
          </div>
        </div>
      ) : null}

      {tab === "training" ? (
        <div className="flex flex-col gap-5">
          {/* Program Header + Rest Timer */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/55 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--brass)]">
                  Assigned Session
                </p>
                <h3 className="font-display text-2xl font-medium text-[var(--ink)]">
                  {activeProgram.title}
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-medium">
                <Flame className="size-3.5 text-[var(--accent)]" />
                <span className="tabular-nums-mono">{activeMember.complianceStreak}d streak</span>
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <div className="relative flex size-10 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 40 40" className="size-10 -rotate-90">
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="var(--line)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={100.5}
                      strokeDashoffset={
                        restSeconds > 0
                          ? 100.5 * (1 - restSeconds / Math.max(1, restTarget))
                          : 100.5
                      }
                      style={{ transition: "stroke-dashoffset 0.9s linear" }}
                    />
                  </svg>
                  <Timer className="absolute size-3.5 text-[var(--accent)]" />
                </div>
                <div>
                  <span className="tabular-nums-mono block text-sm font-semibold leading-none text-[var(--ink)]">
                    {restSeconds > 0 ? formatMmSs(restSeconds) : "Ready"}
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    {restSeconds > 0 ? "rest remaining" : "pick rest window"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[60, 90, 120, 150].map((s) => (
                  <button
                    key={s}
                    type="button"
                    data-testid={`rest-preset-${s}`}
                    onClick={() => {
                      setRestTarget(s);
                      setRestSeconds(s);
                    }}
                    className={`tabular-nums-mono cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      restSeconds > 0 && restTarget === s
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--surface)]"
                        : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]"
                    }`}
                  >
                    {s}s
                  </button>
                ))}
                {restSeconds > 0 ? (
                  <button
                    type="button"
                    onClick={() => setRestSeconds(0)}
                    className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--ink-muted)]"
                  >
                    Stop
                  </button>
                ) : null}
              </div>
            </div>
            <p className="font-hand mt-3 text-xl leading-snug text-[var(--accent)]">
              &ldquo;Slow down the eccentric today — leave one clean rep in the tank.&rdquo; — Coach Devansh
            </p>
          </div>

          {/* Exercise Checklist */}
          <ul className="flex flex-col gap-2.5">
            {activeProgram.exercises.map((item) => (
              <li
                key={item.id}
                onClick={() => toggleTrainingItem(item.id)}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors ${
                  item.done
                    ? "border-[var(--ok)]/30 bg-[var(--ok)]/6"
                    : "border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--surface-alt)]/50"
                }`}
              >
                {item.done ? (
                  <CheckCircle2 className="size-5 shrink-0 text-[var(--ok)]" />
                ) : (
                  <Circle className="size-5 shrink-0 text-[var(--ink-muted)]/60" />
                )}
                <div className="flex-1">
                  <p className={`text-sm font-medium ${item.done ? "line-through text-[var(--ink-muted)]" : ""}`}>
                    {item.name}
                  </p>
                  <p className="tabular-nums-mono mt-0.5 text-xs text-[var(--ink-muted)]">
                    {item.prescription} · Rest {item.restSec}s
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {/* Daily Macros Strip */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Utensils className="size-3.5 text-[var(--accent)]" /> Daily Macros
              </p>
              <span className="tabular-nums-mono text-xs font-semibold text-[var(--ink)]">
                {estimatedKcal.toLocaleString("en-IN")} kcal
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "Protein", val: `${activeProgram.macros.protein}g`, accent: "text-[var(--accent)]" },
                { label: "Carbs", val: `${activeProgram.macros.carbs}g`, accent: "text-[var(--brass)]" },
                { label: "Fats", val: `${activeProgram.macros.fats}g`, accent: "text-[var(--ok)]" },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">{m.label}</p>
                  <p className={`tabular-nums-mono mt-0.5 text-lg font-semibold ${m.accent}`}>{m.val}</p>
                </div>
              ))}
            </div>

            {/* Diet Checklist */}
            <ul className="mt-3 flex flex-col gap-2">
              {activeProgram.diet.map((meal) => (
                <li
                  key={meal.id}
                  onClick={() => toggleDietItem(meal.id)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                    meal.done
                      ? "border-[var(--ok)]/30 bg-[var(--ok)]/6"
                      : "border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]/45"
                  }`}
                >
                  {meal.done ? (
                    <CheckCircle2 className="size-4 shrink-0 text-[var(--ok)]" />
                  ) : (
                    <Circle className="size-4 shrink-0 text-[var(--ink-muted)]/60" />
                  )}
                  <div className="flex-1">
                    <p className={`font-medium ${meal.done ? "line-through text-[var(--ink-muted)]" : "text-[var(--ink)]"}`}>
                      {meal.meal}
                    </p>
                    <p className="text-[var(--ink-muted)]">{meal.detail}</p>
                  </div>
                  <span className="tabular-nums-mono shrink-0 font-medium text-[var(--accent)]">
                    {meal.proteinG}g P
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Mon–Sun Weekly Split */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <Calendar className="size-3.5 text-[var(--brass)]" /> Weekly Split
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WEEK_DAYS.map((day) => (
                <div key={day} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--brass)]">{day}</p>
                  <p className="mt-0.5 text-xs font-medium text-[var(--ink)]">
                    {activeProgram.weeklySplit[day] ?? "Rest"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "billing" ? (
        <div className="flex flex-col gap-6">
          <form
            onSubmit={handleUpiSubmit}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Upload className="size-4 text-[var(--accent)]" /> Upload UPI proof
            </div>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-xs"
            >
              {state.plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatInr(p.priceInr)}
                </option>
              ))}
            </select>
            <input
              required
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="12-digit UTR number"
              className="tabular-nums-mono rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-xs outline-none focus:border-[var(--accent)]"
            />
            <input
              value={upiHandle}
              onChange={(e) => setUpiHandle(e.target.value)}
              placeholder="Your UPI handle (optional)"
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-xs outline-none focus:border-[var(--accent)]"
            />
            <input type="file" accept="image/*" onChange={handleFile} className="text-xs text-[var(--ink-muted)]" />
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[var(--ink)] py-2.5 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)]"
            >
              Submit for approval
            </button>
            {billingMsg ? <p className="text-xs text-[var(--ok)]">{billingMsg}</p> : null}
          </form>

          <div className="flex flex-col gap-2.5">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <FileText className="size-3.5" /> Printable GST invoices
            </h3>
            {memberInvoices.length === 0 ? (
              <p className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--ink-muted)]">
                No invoices issued for {activeMember.name} yet.
              </p>
            ) : (
              memberInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="tabular-nums-mono font-semibold text-[var(--ink)]">{inv.invoiceNumber}</p>
                    <p className="text-[var(--ink-muted)]">
                      {inv.planName} · {formatInr(inv.total, 2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(inv)}
                    className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                  >
                    View
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleFreeze}
            className="flex flex-col gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <PauseCircle className="size-4 text-[var(--warn)]" /> Request freeze days
            </div>
            <textarea
              rows={2}
              required
              value={freezeNote}
              onChange={(e) => setFreezeNote(e.target.value)}
              placeholder="Travel dates or recovery pause..."
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] py-2 text-xs font-medium hover:bg-[var(--surface-alt)]"
            >
              Send freeze request
            </button>
            {freezeMsg ? <p className="text-xs text-[var(--ok)]">{freezeMsg}</p> : null}
          </form>
        </div>
      ) : null}
    </Drawer>
  );
}
