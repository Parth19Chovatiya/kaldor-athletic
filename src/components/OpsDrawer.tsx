"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Camera,
  CameraOff,
  Clock,
  CloudOff,
  Dumbbell,
  KeyRound,
  Lock,
  ReceiptIndianRupee,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { useKaldor } from "@/lib/kaldor-store";
import {
  enqueueOfflineCheckIn,
  listOfflineCheckIns,
  removeOfflineCheckIn,
  type OfflineCheckInItem,
} from "@/lib/offline-queue";
import type { AccessSlot, FloorOverride, GateEvent, LeadStatus } from "@/types/kaldor";

type DeskTab = "floor" | "gate" | "leads";

const KIOSK_PIN_SANDBOX = "4209";
const SLOT_OPTIONS: AccessSlot[] = [
  "Off-Peak (11:00–16:00)",
  "Morning (05:30–11:00)",
  "Evening (16:00–21:30)",
  "All Hours",
];

function formatIstHourLabel(date: Date): string {
  const h =
    Number(
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hour12: false,
      }).format(date)
    ) % 24;
  return `${String(h).padStart(2, "0")}:00`;
}

function formatShortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function OpsDrawer({
  open,
  onClose,
  onOpenCoach,
  onOpenPlans,
}: {
  open: boolean;
  onClose: () => void;
  onOpenCoach: () => void;
  onOpenPlans: () => void;
}) {
  const {
    state,
    floor,
    setFloorStatus,
    checkInMember,
    assignSlot,
    updateLeadStatus,
  } = useKaldor();

  const [tab, setTab] = useState<DeskTab>("floor");
  const [note, setNote] = useState(state.floorNote);
  const [expireMins, setExpireMins] = useState(45);
  const [notice, setNotice] = useState<string | null>(null);

  // Offline Queue
  const [isOnline, setIsOnline] = useState(true);
  const [offlineItems, setOfflineItems] = useState<OfflineCheckInItem[]>([]);

  // QR Gate & Kiosk
  const [lookup, setLookup] = useState("");
  const [selectedZone, setSelectedZone] = useState(state.spaces[0]?.title ?? "Free Weights & Platforms");
  const [overrideReason, setOverrideReason] = useState("");
  const [lastEvent, setLastEvent] = useState<GateEvent | null>(null);
  const [scannerOn, setScannerOn] = useState(false);
  const [scanErr, setScanErr] = useState<string | null>(null);
  const [kioskMode, setKioskMode] = useState(false);
  const [kioskUnlocked, setKioskUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinErr, setPinErr] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  const refreshOfflineQueue = useCallback(async () => {
    try {
      const items = await listOfflineCheckIns();
      setOfflineItems(items);
    } catch {
      setOfflineItems([]);
    }
  }, []);

  const replayOfflineQueue = useCallback(async () => {
    try {
      const items = await listOfflineCheckIns();
      if (items.length === 0) return;
      for (const item of items) {
        checkInMember(item.lookup, "offline_replay", item.zone, item.overrideReason);
        await removeOfflineCheckIn(item.id);
      }
      await refreshOfflineQueue();
      setNotice(`Synced ${items.length} offline check-in${items.length === 1 ? "" : "s"} from IndexedDB.`);
    } catch {
      setNotice("Could not sync offline check-in queue.");
    }
  }, [checkInMember, refreshOfflineQueue]);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void refreshOfflineQueue();
    const onOnline = () => {
      setIsOnline(true);
      void replayOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshOfflineQueue, replayOfflineQueue]);

  useEffect(() => {
    if (!open && scannerOn) {
      scannerRef.current?.stop().catch(() => undefined);
      setScannerOn(false);
    }
  }, [open, scannerOn]);

  const hourlyWave = useMemo(() => {
    const now = Date.now();
    const buckets: { label: string; key: string; count: number }[] = [];
    for (let i = 9; i >= 0; i--) {
      const d = new Date(now - i * 3_600_000);
      const label = formatIstHourLabel(d);
      buckets.push({ label, key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`, count: 0 });
    }
    for (const evt of state.gateEvents) {
      const d = new Date(evt.timestamp);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
      const match = buckets.find((b) => b.key === key);
      if (match) match.count += 1;
    }
    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    return { buckets, maxCount };
  }, [state.gateEvents]);

  const toggleScanner = async () => {
    setScanErr(null);
    if (scannerOn) {
      await scannerRef.current?.stop().catch(() => undefined);
      scannerRef.current?.clear();
      scannerRef.current = null;
      setScannerOn(false);
      return;
    }
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("kaldor-qr-reader");
      scannerRef.current = qr;
      setScannerOn(true);
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 200, height: 200 } },
        (decoded) => {
          const evt = checkInMember(decoded, kioskMode ? "kiosk_pin" : "qr", selectedZone);
          setLastEvent(evt);
        },
        () => undefined
      );
    } catch {
      setScannerOn(false);
      setScanErr("Camera unavailable — use manual ID or dynamic KLD1. token below.");
    }
  };

  const handleManualCheckIn = async (reason?: string) => {
    if (!lookup.trim()) return;
    const method: GateEvent["method"] = kioskMode ? "kiosk_pin" : "manual";

    if (!isOnline) {
      await enqueueOfflineCheckIn({
        id: `off-${Date.now()}`,
        lookup: lookup.trim(),
        zone: selectedZone,
        method: kioskMode ? "kiosk_pin" : "manual",
        overrideReason: reason,
        queuedAt: new Date().toISOString(),
      });
      await refreshOfflineQueue();
      setNotice("Offline — check-in queued in IndexedDB and will auto-replay on reconnect.");
      setLookup("");
      return;
    }

    const evt = checkInMember(lookup, method, selectedZone, reason);
    setLastEvent(evt);
    if (!evt) {
      setNotice("No member matched that code, phone, or token.");
      return;
    }
    setNotice(null);
    if (evt.verdict === "allowed" || evt.verdict === "override") {
      setLookup("");
      setOverrideReason("");
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === KIOSK_PIN_SANDBOX) {
      setKioskUnlocked(true);
      setPinErr(null);
      setPinInput("");
    } else {
      setPinErr("Incorrect kiosk PIN. Demo sandbox PIN is 4209.");
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Daily Desk"
      subtitle="Floor status & QR gate · Redacted demo"
      maxWidthClass="max-w-xl"
    >
      {/* Quick jump pills to separate dedicated views */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/50 px-3 py-2 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-[var(--ink-muted)]">Dedicated views:</span>
        <button
          type="button"
          onClick={onOpenCoach}
          data-testid="desk-jump-coach"
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 font-medium text-[var(--ink)] hover:border-[var(--accent)]"
        >
          <Dumbbell className="size-3 text-[var(--accent)]" /> Coach Studio
        </button>
        <button
          type="button"
          onClick={onOpenPlans}
          data-testid="desk-jump-plans"
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 font-medium text-[var(--ink)] hover:border-[var(--accent)]"
        >
          <ReceiptIndianRupee className="size-3 text-[var(--brass)]" /> Billing &amp; Plans
        </button>
      </div>

      {/* Focused 3-tab Daily Desk */}
      <div className="mb-5 flex rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
        {([
          { id: "floor", label: "Floor Status" },
          { id: "gate", label: "QR Gate" },
          { id: "leads", label: `Leads (${state.leads.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`ops-tab-${t.id}`}
            onClick={() => {
              setTab(t.id);
              setNotice(null);
            }}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition-colors ${
              tab === t.id
                ? "bg-[var(--ink)] text-[var(--surface)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice ? (
        <div
          data-testid="ops-notice"
          className="mb-4 rounded-xl border border-[var(--ok)]/25 bg-[var(--ok)]/8 px-4 py-2.5 text-xs text-[var(--ok)]"
        >
          {notice}
        </div>
      ) : null}

      {/* ======================= TAB 1: FLOOR STATUS ======================= */}
      {tab === "floor" ? (
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5">
            <p className="text-xs text-[var(--ink-muted)]">
              Current live state:{" "}
              <strong className="text-[var(--ink)]">
                {floor.label} ({floor.liveCount}/{floor.capacity})
              </strong>
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {([
                { mode: "auto" as FloorOverride, label: "Auto", active: "bg-[var(--ok)] text-[var(--surface)]" },
                { mode: "busy" as FloorOverride, label: "Busy", active: "bg-[var(--warn)] text-[var(--surface)]" },
                { mode: "full" as FloorOverride, label: "Full", active: "bg-[var(--alert)] text-[var(--surface)]" },
              ]).map((btn) => (
                <button
                  key={btn.mode}
                  type="button"
                  data-testid={`ops-floor-${btn.mode}`}
                  onClick={() => setFloorStatus(btn.mode, btn.mode === "auto" ? null : expireMins, note)}
                  className={`cursor-pointer rounded-full py-2.5 text-xs font-semibold transition-colors ${
                    state.floorOverride === btn.mode
                      ? btn.active
                      : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-alt)]"
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Clock className="size-3.5" />
              <span>Auto-expire:</span>
              {[30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setExpireMins(m)}
                  className={`tabular-nums-mono cursor-pointer rounded-full border px-3 py-1 ${
                    expireMins === m
                      ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                      : "border-[var(--line)] bg-[var(--surface)]"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <label className="mt-4 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--ink)]">1-line public floor note</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Shown on the hero strip and member pass..."
                data-testid="ops-floor-note"
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              />
            </label>
          </div>

          {/* Hourly Traffic Wave */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5" data-testid="ops-traffic-wave">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Activity className="size-4 text-[var(--accent)]" /> Hourly Traffic Wave (IST)
              </div>
              <span className="tabular-nums-mono text-[11px] text-[var(--ink-muted)]">
                {state.gateEvents.length} events
              </span>
            </div>
            <div className="flex h-28 items-end gap-2 border-b border-[var(--line)] pb-2">
              {hourlyWave.buckets.map((b) => {
                const barHeightPx =
                  b.count === 0 ? 8 : Math.max(24, Math.round((b.count / hourlyWave.maxCount) * 76));
                const barTone =
                  b.count >= 2
                    ? "bg-[var(--accent)]"
                    : b.count === 1
                      ? "bg-[var(--brass)]"
                      : "bg-[var(--line)]";
                return (
                  <div key={b.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="tabular-nums-mono text-[10px] text-[var(--ink-muted)]">
                      {b.count > 0 ? b.count : ""}
                    </span>
                    <div
                      className={`w-full max-w-[34px] rounded-t-md transition-all ${barTone}`}
                      style={{ height: `${barHeightPx}px` }}
                      title={`${b.label} IST: ${b.count} check-in(s)`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              {hourlyWave.buckets.map((b, idx) => (
                <span
                  key={b.key}
                  className="tabular-nums-mono flex-1 text-center text-[9px] text-[var(--ink-muted)]"
                >
                  {idx % 2 === 0 ? b.label.slice(0, 2) : ""}
                </span>
              ))}
            </div>
          </div>

          {/* 4 Space Occupancy Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {state.spaces.map((sp) => {
              const ratio = Math.min(100, Math.round((sp.currentAthletes / sp.capacity) * 100));
              const fill =
                ratio >= 80 ? "bg-[var(--alert)]" : ratio >= 55 ? "bg-[var(--warn)]" : "bg-[var(--ok)]";
              return (
                <div key={sp.id} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--ink)]">{sp.title}</span>
                    <span className="tabular-nums-mono text-[var(--ink-muted)]">
                      {sp.currentAthletes}/{sp.capacity}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
                    <div className={`h-full rounded-full ${fill}`} style={{ width: `${ratio}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ========================= TAB 2: QR GATE ========================= */}
      {tab === "gate" ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ScanLine className="size-4 text-[var(--accent)]" /> Optical QR &amp; Lookup
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="ops-kiosk-toggle"
                onClick={() => {
                  const next = !kioskMode;
                  setKioskMode(next);
                  if (!next) {
                    setKioskUnlocked(false);
                    setPinErr(null);
                  }
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  kioskMode
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--surface)]"
                    : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                {kioskMode ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
                {kioskMode ? "Kiosk ON" : "Kiosk PIN"}
              </button>
              <button
                type="button"
                onClick={() => void toggleScanner()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium"
              >
                {scannerOn ? <CameraOff className="size-3.5" /> : <Camera className="size-3.5" />}
                {scannerOn ? "Stop" : "Scan QR"}
              </button>
            </div>
          </div>

          {kioskMode && !kioskUnlocked ? (
            <form
              onSubmit={handlePinSubmit}
              className="flex flex-col gap-2 rounded-2xl border border-[var(--brass)]/40 bg-[var(--surface-alt)]/55 p-4 text-xs sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2">
                <KeyRound className="size-4 shrink-0 text-[var(--brass)]" />
                <span>Desk override locked. Enter Kiosk PIN (sandbox: <strong className="tabular-nums-mono">4209</strong>)</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN"
                  maxLength={6}
                  className="tabular-nums-mono w-24 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-lg bg-[var(--ink)] px-3 py-1.5 text-xs font-medium text-[var(--surface)]"
                >
                  Unlock
                </button>
              </div>
              {pinErr ? <p className="w-full text-[var(--alert)]">{pinErr}</p> : null}
            </form>
          ) : null}

          <div
            id="kaldor-qr-reader"
            className={scannerOn ? "overflow-hidden rounded-2xl border border-[var(--line)]" : "hidden"}
          />
          {scanErr ? <p className="text-xs text-[var(--warn)]">{scanErr}</p> : null}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              aria-label="Training zone"
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-xs sm:w-48"
            >
              {state.spaces.map((sp) => (
                <option key={sp.id} value={sp.title}>
                  {sp.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder="Member ID or KLD1. token..."
              data-testid="ops-gate-input"
              className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={() => void handleManualCheckIn()}
              data-testid="ops-gate-verify"
              className="cursor-pointer rounded-xl bg-[var(--ink)] px-4 py-2.5 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)]"
            >
              Verify
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[var(--ink-muted)]">Demo IDs:</span>
            {["KLD-104", "KLD-112", "KLD-119"].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLookup(code)}
                className="tabular-nums-mono cursor-pointer rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-0.5 hover:border-[var(--accent)]"
              >
                {code}
              </button>
            ))}
          </div>

          {lastEvent ? (
            <div
              data-testid="ops-gate-verdict"
              className={`rounded-2xl border p-4 text-xs ${
                lastEvent.verdict === "allowed" || lastEvent.verdict === "override"
                  ? "border-[var(--ok)]/30 bg-[var(--ok)]/8 text-[var(--ok)]"
                  : lastEvent.verdict === "flag"
                    ? "border-[var(--warn)]/35 bg-[var(--warn)]/8 text-[var(--warn)]"
                    : "border-[var(--alert)]/35 bg-[var(--alert)]/8 text-[var(--alert)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold uppercase tracking-wider">
                  {lastEvent.verdict.replace("_", " ")}
                </p>
                <span className="font-mono text-[10px] text-[var(--ink-muted)]">{lastEvent.zone}</span>
              </div>
              <p className="mt-1 text-sm text-[var(--ink)]">
                {lastEvent.memberName} ({lastEvent.memberCode})
              </p>
              <p className="mt-0.5 text-[var(--ink-muted)]">{lastEvent.note}</p>

              {(lastEvent.verdict === "denied" || lastEvent.verdict === "flag") &&
              (!kioskMode || kioskUnlocked) ? (
                <div className="mt-3 flex gap-2 border-t border-[var(--line)] pt-3">
                  <input
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Mandatory owner override reason..."
                    className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    disabled={!overrideReason.trim()}
                    onClick={() => void handleManualCheckIn(overrideReason)}
                    className="cursor-pointer rounded-lg bg-[var(--warn)] px-3 py-1.5 text-xs font-medium text-[var(--surface)] disabled:opacity-40"
                  >
                    Override
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Member Slot Assignment */}
          <div className="border-t border-[var(--line)] pt-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Slot Assignment
            </h3>
            <div className="flex flex-col gap-2">
              {state.members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink)]">
                      {m.name}{" "}
                      <span className="tabular-nums-mono font-normal text-[var(--ink-muted)]">({m.code})</span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{m.planName} · {m.status}</p>
                  </div>
                  <select
                    value={m.slot}
                    aria-label={`Slot for ${m.name}`}
                    onChange={(e) => {
                      assignSlot(m.id, e.target.value as AccessSlot);
                      setNotice(`Assigned ${m.name} to ${e.target.value}.`);
                    }}
                    className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px]"
                  >
                    {SLOT_OPTIONS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ========================= TAB 3: LEADS =========================== */}
      {tab === "leads" ? (
        <ul className="flex flex-col gap-3">
          {state.leads.map((lead) => (
            <li key={lead.id} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{lead.name}</p>
                  <p className="tabular-nums-mono text-xs text-[var(--ink-muted)]">
                    {lead.phone} · {lead.preferredSlot}
                  </p>
                  {lead.planInterest ? (
                    <p className="mt-1 text-[11px] text-[var(--accent)]">Interest: {lead.planInterest}</p>
                  ) : null}
                </div>
                <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium">
                  {lead.status}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(["New", "Trial Booked", "Converted"] as LeadStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateLeadStatus(lead.id, st)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs transition-colors ${
                      lead.status === st
                        ? "bg-[var(--ink)] text-[var(--surface)]"
                        : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {/* ALWAYS-ACCESSIBLE PROOF PANEL: Audit Log + Offline Queue */}
      <div
        className="mt-6 flex flex-col gap-3 border-t border-[var(--line)] pt-5"
        data-testid="ops-proof-panel"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/55 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <CloudOff className={`size-4 ${isOnline ? "text-[var(--ok)]" : "text-[var(--warn)]"}`} />
            <span>
              <strong>{isOnline ? "Online" : "Offline"}</strong> · IndexedDB Queue:{" "}
              <span className="tabular-nums-mono font-semibold">{offlineItems.length} pending</span>
            </span>
          </div>
          <button
            type="button"
            disabled={offlineItems.length === 0 || !isOnline}
            onClick={() => void replayOfflineQueue()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 font-medium disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RefreshCw className="size-3" /> Sync Queue
          </button>
        </div>

        <div data-testid="ops-audit-log">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            <ShieldCheck className="size-3.5 text-[var(--ok)]" /> Audit Log (Overrides &amp; Approvals)
          </h3>
          <ul className="flex flex-col gap-1.5">
            {state.auditLogs.slice(0, 5).map((aud) => (
              <li
                key={aud.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[11px]"
              >
                <div>
                  <span className="font-mono font-semibold text-[var(--ink)]">{aud.action}</span>
                  <span className="text-[var(--ink-muted)]"> — {aud.detail}</span>
                </div>
                <span className="tabular-nums-mono shrink-0 text-[10px] text-[var(--ink-muted)]">
                  {formatShortTime(aud.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Drawer>
  );
}
