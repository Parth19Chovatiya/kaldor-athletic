"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  CloudOff,
  Dumbbell,
  FileText,
  Flame,
  KeyRound,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Trash2,
  Unlock,
  XCircle,
} from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { formatInr, useKaldor } from "@/lib/kaldor-store";
import {
  enqueueOfflineCheckIn,
  listOfflineCheckIns,
  removeOfflineCheckIn,
  type OfflineCheckInItem,
} from "@/lib/offline-queue";
import type {
  AccessSlot,
  FloorOverride,
  GateEvent,
  GstInvoice,
  LeadStatus,
  MemberProgram,
  MembershipPlan,
  TrainingSetItem,
} from "@/types/kaldor";

type OpsTab = "floor" | "gate" | "coach" | "billing" | "leads";

const KIOSK_PIN_SANDBOX = "4209";
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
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
  onOpenInvoice,
}: {
  open: boolean;
  onClose: () => void;
  onOpenInvoice: (inv: GstInvoice) => void;
}) {
  const {
    state,
    floor,
    setFloorStatus,
    checkInMember,
    approvePayment,
    rejectPayment,
    savePlan,
    deletePlan,
    assignSlot,
    deductPtCredit,
    saveProgram,
    sendWhatsAppEvent,
    updateLeadStatus,
  } = useKaldor();

  const [tab, setTab] = useState<OpsTab>("floor");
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

  // Coach Editor
  const [coachMemberId, setCoachMemberId] = useState(state.members[0]?.id ?? "mem-1");
  const [draftProgram, setDraftProgram] = useState<MemberProgram>(() => {
    return (
      state.programs.find((p) => p.memberId === (state.members[0]?.id ?? "mem-1")) ??
      state.programs[0]
    );
  });

  // Billing & Plans CRUD
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    tagline: "",
    priceInr: "9500",
    durationDays: "90",
    accessWindow: "05:30 AM – 10:30 PM IST",
    ptCredits: "1",
    freezeDays: "10",
    perksText: "All 4 sunlit training spaces\nDigital QR keycard & towel service",
    featured: false,
  });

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

  // Sync draft program when coach selects another member
  useEffect(() => {
    const found = state.programs.find((p) => p.memberId === coachMemberId);
    if (found) {
      setDraftProgram({
        ...found,
        exercises: found.exercises.map((e) => ({ ...e })),
        diet: found.diet.map((d) => ({ ...d })),
        macros: { ...found.macros },
        weeklySplit: { ...found.weeklySplit },
      });
    }
  }, [coachMemberId, state.programs]);

  // Compute hourly traffic wave from gateEvents (last 10 hours in IST)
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

  // Billing KPIs
  const billingKpis = useMemo(() => {
    const approvedTotal = state.payments
      .filter((p) => p.status === "approved")
      .reduce((sum, p) => sum + p.amountInr, 0);
    const gstCollected = state.invoices.reduce((sum, inv) => sum + inv.cgst + inv.sgst, 0);
    const pendingCount = state.payments.filter((p) => p.status === "pending").length;
    return {
      approvedTotal,
      gstCollected,
      pendingCount,
      invoiceCount: state.invoices.length,
    };
  }, [state.payments, state.invoices]);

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
      setScanErr("Camera unavailable — use manual phone, member ID, or dynamic QR token below.");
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

  const handleApprove = (paymentId: string) => {
    const res = approvePayment(paymentId);
    if (res.invoice) onOpenInvoice(res.invoice);
    setNotice(
      res.alreadyApproved
        ? "Already approved — idempotent guard prevented duplicate invoice."
        : `Approved & generated GST invoice ${res.invoice?.invoiceNumber}.`
    );
  };

  const startEditPlan = (plan: MembershipPlan) => {
    setEditingPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      tagline: plan.tagline,
      priceInr: String(plan.priceInr),
      durationDays: String(plan.durationDays),
      accessWindow: plan.accessWindow,
      ptCredits: String(plan.ptCredits),
      freezeDays: String(plan.freezeDays),
      perksText: plan.perks.join("\n"),
      featured: Boolean(plan.featured),
    });
  };

  const resetPlanForm = () => {
    setEditingPlanId(null);
    setPlanForm({
      name: "",
      tagline: "",
      priceInr: "9500",
      durationDays: "90",
      accessWindow: "05:30 AM – 10:30 PM IST",
      ptCredits: "1",
      freezeDays: "10",
      perksText: "All 4 sunlit training spaces\nDigital QR keycard & towel service",
      featured: false,
    });
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(planForm.priceInr);
    const days = Number(planForm.durationDays);
    if (!planForm.name.trim() || !Number.isFinite(price) || price <= 0) return;
    savePlan({
      id: editingPlanId ?? undefined,
      name: planForm.name.trim(),
      tagline: planForm.tagline.trim() || "Architectural strength & calm daylight.",
      priceInr: Math.round(price),
      durationDays: Math.max(1, Math.round(days || 30)),
      accessWindow: planForm.accessWindow.trim() || "05:30 AM – 10:30 PM IST",
      ptCredits: Math.max(0, Math.round(Number(planForm.ptCredits) || 0)),
      freezeDays: Math.max(0, Math.round(Number(planForm.freezeDays) || 0)),
      perks: planForm.perksText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      featured: planForm.featured,
    });
    setNotice(editingPlanId ? `Updated plan "${planForm.name.trim()}" on live club page.` : `Added plan "${planForm.name.trim()}" to live club page.`);
    resetPlanForm();
  };

  const coachMember = state.members.find((m) => m.id === coachMemberId) ?? state.members[0];
  const draftKcal =
    draftProgram.macros.protein * 4 +
    draftProgram.macros.carbs * 4 +
    draftProgram.macros.fats * 9;

  const updateExerciseField = (id: string, field: keyof TrainingSetItem, value: string | number) => {
    setDraftProgram((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => (ex.id === id ? { ...ex, [field]: value } : ex)),
    }));
  };

  const addExercise = () => {
    setDraftProgram((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        { id: `ex-${Date.now()}`, name: "New Exercise", prescription: "3 × 10", restSec: 90, done: false },
      ],
    }));
  };

  const removeExercise = (id: string) => {
    setDraftProgram((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => ex.id !== id),
    }));
  };

  const handleSaveProgram = () => {
    saveProgram(draftProgram);
    setNotice(`Synced workout, macros & weekly split to ${coachMember.name}'s Member Pass.`);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Staff & Owner Ops"
      subtitle="Unified club command"
      maxWidthClass="max-w-2xl"
    >
      {/* 5 Tabs — single scrollable row on narrow phones */}
      <div className="no-scrollbar mb-6 flex flex-nowrap gap-1 overflow-x-auto rounded-full border border-[var(--line)] bg-[var(--bg)] p-1 sm:flex-wrap sm:overflow-visible">
        {([
          { id: "floor", label: "Floor Status" },
          { id: "gate", label: "QR Gate" },
          { id: "coach", label: "Coach" },
          { id: "billing", label: "UPI & GST" },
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
            className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium transition-colors sm:flex-1 sm:px-3 ${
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

          {/* Hourly Traffic Wave (from actual gateEvents timestamps) */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5" data-testid="ops-traffic-wave">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Activity className="size-4 text-[var(--accent)]" /> Hourly Traffic Wave (IST)
              </div>
              <span className="tabular-nums-mono text-[11px] text-[var(--ink-muted)]">
                {state.gateEvents.length} recorded events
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
            <div className="mt-2 flex gap-1.5">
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
                  <p className="mt-2 text-[11px] text-[var(--ink-muted)]">{sp.detail}</p>
                </div>
              );
            })}
          </div>

          {/* IndexedDB Offline Check-in Queue */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/55 px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <CloudOff className={`size-4 ${isOnline ? "text-[var(--ok)]" : "text-[var(--warn)]"}`} />
              <span>
                <strong>{isOnline ? "Online" : "Offline"}</strong> · IndexedDB queue:{" "}
                <span className="tabular-nums-mono font-semibold">{offlineItems.length}</span> pending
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
        </div>
      ) : null}

      {/* ========================= TAB 2: QR GATE ========================= */}
      {tab === "gate" ? (
        <div className="flex flex-col gap-5">
          {/* Header controls: Scan + Kiosk Mode */}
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

          {/* Zone Selector + Input */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              aria-label="Training zone"
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-xs sm:w-52"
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
              placeholder="Member ID, phone, or KLD1. dynamic token..."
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

          {/* 1-Click Slot Assignment Roster */}
          <div className="border-t border-[var(--line)] pt-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Member Slot Assignment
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
                      <span className="tabular-nums-mono font-normal text-[var(--ink-muted)]">
                        ({m.code})
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {m.planName} · {m.status} · {m.ptCreditsRemaining} PT
                    </p>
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

          {/* Recent Entries */}
          <div className="border-t border-[var(--line)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Recent entries
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {state.gateEvents.slice(0, 6).map((ge) => (
                <li
                  key={ge.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-[var(--ink)]">
                      {ge.memberName}{" "}
                      <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                        · {ge.zone} · {ge.method}
                      </span>
                    </p>
                    <p className="text-[var(--ink-muted)]">{ge.note}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                      ge.verdict === "replay_blocked" || ge.verdict === "denied"
                        ? "bg-[var(--alert)]/12 text-[var(--alert)]"
                        : ge.verdict === "flag" || ge.verdict === "override"
                          ? "bg-[var(--warn)]/12 text-[var(--warn)]"
                          : "bg-[var(--ok)]/12 text-[var(--ok)]"
                    }`}
                  >
                    {ge.verdict.replace("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Audit Log Feed */}
          <div className="border-t border-[var(--line)] pt-4" data-testid="ops-audit-log">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <ShieldCheck className="size-3.5 text-[var(--ok)]" /> Audit Log
            </h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {state.auditLogs.slice(0, 8).map((aud) => (
                <li
                  key={aud.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-alt)]/40 px-3 py-2 text-[11px]"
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
      ) : null}

      {/* ========================= TAB 3: COACH =========================== */}
      {tab === "coach" ? (
        <div className="flex flex-col gap-5">
          {/* Client Selector */}
          <div className="flex flex-wrap gap-2">
            {state.members.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`coach-client-${m.code}`}
                onClick={() => setCoachMemberId(m.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                  m.id === coachMember.id
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                    : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:bg-[var(--surface-alt)]"
                }`}
              >
                <span>{m.name}</span>
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] opacity-80">
                  <Flame className="size-3" /> {m.complianceStreak}d
                </span>
              </button>
            ))}
          </div>

          {/* Client Summary & 1-Click -1 PT */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/55 p-4">
            <div>
              <p className="font-display text-2xl font-medium text-[var(--ink)]">{coachMember.name}</p>
              <p className="tabular-nums-mono text-xs text-[var(--ink-muted)]">
                {coachMember.code} · {coachMember.planName} · {coachMember.complianceStreak}d streak
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  PT Credits
                </p>
                <p data-testid="coach-pt-count" className="tabular-nums-mono text-xl font-semibold text-[var(--ink)]">
                  {coachMember.ptCreditsRemaining}
                </p>
              </div>
              <button
                type="button"
                data-testid="coach-deduct-pt"
                disabled={coachMember.ptCreditsRemaining <= 0}
                onClick={() => {
                  deductPtCredit(coachMember.id);
                  setNotice(`Deducted 1 PT credit for ${coachMember.name}.`);
                }}
                className="cursor-pointer rounded-full bg-[var(--ink)] px-3.5 py-2 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)] disabled:opacity-40"
              >
                -1 PT
              </button>
            </div>
          </div>

          {/* Program Title & Exercises */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Dumbbell className="size-3.5 text-[var(--accent)]" /> Today&apos;s Exercises
              </p>
              <button
                type="button"
                onClick={addExercise}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium"
              >
                <Plus className="size-3" /> Add Exercise
              </button>
            </div>

            <input
              value={draftProgram.title}
              onChange={(e) => setDraftProgram((p) => ({ ...p, title: e.target.value }))}
              placeholder="Session title..."
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-medium outline-none focus:border-[var(--accent)]"
            />

            <div className="flex flex-col gap-2.5">
              {draftProgram.exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:gap-1.5 sm:border-0 sm:bg-transparent sm:p-0"
                >
                  <input
                    value={ex.name}
                    onChange={(e) => updateExerciseField(ex.id, "name", e.target.value)}
                    placeholder="Movement"
                    className="col-span-12 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-xs sm:col-span-5 sm:bg-[var(--surface)] sm:py-1.5"
                  />
                  <input
                    value={ex.prescription}
                    onChange={(e) => updateExerciseField(ex.id, "prescription", e.target.value)}
                    placeholder="Sets × reps"
                    className="col-span-7 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-xs sm:col-span-4 sm:bg-[var(--surface)] sm:py-1.5"
                  />
                  <input
                    type="number"
                    min={15}
                    value={ex.restSec}
                    onChange={(e) => updateExerciseField(ex.id, "restSec", Number(e.target.value) || 60)}
                    aria-label="Rest seconds"
                    className="tabular-nums-mono col-span-3 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-2 text-xs sm:col-span-2 sm:bg-[var(--surface)] sm:py-1.5"
                  />
                  <button
                    type="button"
                    aria-label="Remove exercise"
                    onClick={() => removeExercise(ex.id)}
                    className="col-span-2 flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg p-1.5 text-[var(--ink-muted)] hover:text-[var(--alert)] sm:col-span-1"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Macros Editor */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Daily Macros (g)
              </span>
              <span className="tabular-nums-mono font-semibold text-[var(--ink)]">
                {draftKcal.toLocaleString("en-IN")} kcal
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(["protein", "carbs", "fats"] as const).map((macro) => (
                <label key={macro} className="flex flex-col gap-1 text-[11px] capitalize text-[var(--ink-muted)]">
                  {macro}
                  <input
                    type="number"
                    min={0}
                    value={draftProgram.macros[macro]}
                    onChange={(e) =>
                      setDraftProgram((p) => ({
                        ...p,
                        macros: { ...p.macros, [macro]: Math.max(0, Number(e.target.value) || 0) },
                      }))
                    }
                    className="tabular-nums-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Mon–Sun Weekly Split */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Mon–Sun Split
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WEEK_DAYS.map((day) => (
                <label key={day} className="flex flex-col gap-1 text-[10px] font-mono uppercase text-[var(--brass)]">
                  {day}
                  <input
                    value={draftProgram.weeklySplit[day] ?? ""}
                    onChange={(e) =>
                      setDraftProgram((p) => ({
                        ...p,
                        weeklySplit: { ...p.weeklySplit, [day]: e.target.value },
                      }))
                    }
                    className="font-sans rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs normal-case text-[var(--ink)]"
                  />
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            data-testid="coach-save-program"
            onClick={handleSaveProgram}
            className="cursor-pointer rounded-full bg-[var(--ink)] py-3 text-xs font-semibold text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            Save &amp; Sync to Member Pass
          </button>
        </div>
      ) : null}

      {/* ======================= TAB 4: UPI & GST ========================= */}
      {tab === "billing" ? (
        <div className="flex flex-col gap-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Approved</p>
              <p className="tabular-nums-mono mt-1 text-base font-semibold text-[var(--ink)]">
                {formatInr(billingKpis.approvedTotal)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">GST 18%</p>
              <p className="tabular-nums-mono mt-1 text-base font-semibold text-[var(--brass)]">
                {formatInr(billingKpis.gstCollected)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Pending</p>
              <p className="tabular-nums-mono mt-1 text-base font-semibold text-[var(--warn)]">
                {billingKpis.pendingCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Invoices</p>
              <p className="tabular-nums-mono mt-1 text-base font-semibold text-[var(--ok)]">
                {billingKpis.invoiceCount}
              </p>
            </div>
          </div>

          {/* UPI Approval Queue */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              UPI Proof Queue
            </h3>
            {state.payments.map((p) => {
              const invoice = state.invoices.find((i) => i.paymentId === p.id);
              return (
                <div key={p.id} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {p.memberName} ({p.memberCode})
                      </p>
                      <p className="tabular-nums-mono mt-0.5 text-xs text-[var(--ink-muted)]">
                        {p.planName} · {formatInr(p.amountInr)} · UTR {p.utr}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        p.status === "approved"
                          ? "bg-[var(--ok)]/12 text-[var(--ok)]"
                          : p.status === "rejected"
                            ? "bg-[var(--alert)]/12 text-[var(--alert)]"
                            : "bg-[var(--warn)]/12 text-[var(--warn)]"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>

                  {p.screenshotDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.screenshotDataUrl}
                      alt="UPI proof screenshot"
                      className="mt-3 max-h-40 rounded-xl border border-[var(--line)] object-contain"
                    />
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          data-testid={`ops-approve-${p.utr}`}
                          onClick={() => handleApprove(p.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ok)] px-3.5 py-1.5 text-xs font-medium text-[var(--surface)]"
                        >
                          <CheckCircle2 className="size-3.5" /> Approve &amp; Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectId(p.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--alert)]/35 px-3.5 py-1.5 text-xs font-medium text-[var(--alert)]"
                        >
                          <XCircle className="size-3.5" /> Reject
                        </button>
                      </>
                    ) : invoice ? (
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(invoice)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium"
                      >
                        <FileText className="size-3.5" /> Open GST Invoice
                      </button>
                    ) : null}
                  </div>

                  {rejectId === p.id ? (
                    <div className="mt-3 flex gap-2 border-t border-[var(--line)] pt-3">
                      <input
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason for rejection..."
                        className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={!rejectReason.trim()}
                        onClick={() => {
                          rejectPayment(p.id, rejectReason);
                          setRejectId(null);
                          setRejectReason("");
                        }}
                        className="cursor-pointer rounded-lg bg-[var(--alert)] px-3 py-1.5 text-xs font-medium text-[var(--surface)] disabled:opacity-40"
                      >
                        Confirm
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Full INR Plans CRUD */}
          <div className="border-t border-[var(--line)] pt-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Membership Plans CRUD (Syncs Live to Club Page)
            </h3>

            <div className="mb-4 flex flex-col gap-2">
              {state.plans.map((pl) => (
                <div
                  key={pl.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink)]">
                      {pl.name}{" "}
                      <span className="tabular-nums-mono font-normal text-[var(--accent)]">
                        {formatInr(pl.priceInr)}
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {pl.durationDays}d · {pl.ptCredits} PT · {pl.freezeDays} freeze · {pl.accessWindow}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditPlan(pl)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px]"
                    >
                      <Pencil className="size-3" /> Edit
                    </button>
                    {state.plans.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          deletePlan(pl.id);
                          setNotice(`Removed tier "${pl.name}".`);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--alert)]/30 bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--alert)]"
                      >
                        <Trash2 className="size-3" /> Delete
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSavePlan}
              className="flex flex-col gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/45 p-4 text-xs"
            >
              <p className="font-semibold text-[var(--ink)]">
                {editingPlanId ? "Edit Plan Tier" : "Add New Plan Tier"}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Tier name (e.g. Executive Quarter)"
                  data-testid="ops-plan-name"
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                />
                <input
                  required
                  type="number"
                  min={1}
                  value={planForm.priceInr}
                  onChange={(e) => setPlanForm((f) => ({ ...f, priceInr: e.target.value }))}
                  placeholder="Price in INR"
                  data-testid="ops-plan-price"
                  className="tabular-nums-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                />
                <input
                  value={planForm.tagline}
                  onChange={(e) => setPlanForm((f) => ({ ...f, tagline: e.target.value }))}
                  placeholder="Short tagline"
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 sm:col-span-2"
                />
                <input
                  type="number"
                  min={1}
                  value={planForm.durationDays}
                  onChange={(e) => setPlanForm((f) => ({ ...f, durationDays: e.target.value }))}
                  placeholder="Duration days"
                  className="tabular-nums-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                />
                <input
                  value={planForm.accessWindow}
                  onChange={(e) => setPlanForm((f) => ({ ...f, accessWindow: e.target.value }))}
                  placeholder="Access window"
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                />
                <input
                  type="number"
                  min={0}
                  value={planForm.ptCredits}
                  onChange={(e) => setPlanForm((f) => ({ ...f, ptCredits: e.target.value }))}
                  placeholder="PT credits"
                  className="tabular-nums-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                />
                <input
                  type="number"
                  min={0}
                  value={planForm.freezeDays}
                  onChange={(e) => setPlanForm((f) => ({ ...f, freezeDays: e.target.value }))}
                  placeholder="Freeze days"
                  className="tabular-nums-mono rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                />
              </div>
              <textarea
                rows={2}
                value={planForm.perksText}
                onChange={(e) => setPlanForm((f) => ({ ...f, perksText: e.target.value }))}
                placeholder="One perk per line..."
                className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={planForm.featured}
                    onChange={(e) => setPlanForm((f) => ({ ...f, featured: e.target.checked }))}
                  />
                  <span>Highlight as &ldquo;Most chosen&rdquo;</span>
                </label>
                <div className="flex gap-2">
                  {editingPlanId ? (
                    <button
                      type="button"
                      onClick={resetPlanForm}
                      className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5"
                    >
                      Cancel
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    data-testid="ops-plan-save"
                    className="cursor-pointer rounded-full bg-[var(--ink)] px-4 py-1.5 font-medium text-[var(--surface)] hover:bg-[var(--accent)]"
                  >
                    {editingPlanId ? "Update Tier" : "Add Tier"}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* WhatsApp Notification Dispatch Log (Stub Mode) */}
          <div className="border-t border-[var(--line)] pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <MessageCircle className="size-3.5 text-[var(--ok)]" /> WhatsApp Dispatch Log (Stub Mode)
              </h3>
              <button
                type="button"
                data-testid="ops-wa-test"
                onClick={() => {
                  const target = state.members[1] ?? state.members[0];
                  sendWhatsAppEvent(
                    "renewal_2d",
                    target.name,
                    target.phone,
                    `2-day renewal reminder: ${target.planName} pass at Kaldor Athletic renews shortly.`
                  );
                  setNotice(`Queued WhatsApp stub message to ${target.name}.`);
                }}
                className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[11px] font-medium hover:border-[var(--accent)]"
              >
                Test 2d Renewal
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              {state.notifications.slice(0, 6).map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink)]">
                      {n.recipientName}{" "}
                      <span className="font-mono text-[10px] font-normal text-[var(--ink-muted)]">
                        {n.eventType} · {n.mode}
                      </span>
                    </span>
                    <span className="tabular-nums-mono text-[10px] text-[var(--ink-muted)]">
                      {formatShortTime(n.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{n.message}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* ========================= TAB 5: LEADS =========================== */}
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
                    <p className="mt-1 text-[11px] text-[var(--accent)]">
                      Interest: {lead.planInterest}
                    </p>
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
    </Drawer>
  );
}
