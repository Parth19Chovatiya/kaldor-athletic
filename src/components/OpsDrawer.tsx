"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  FileText,
  ScanLine,
  XCircle,
} from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { formatInr, useKaldor } from "@/lib/kaldor-store";
import type { FloorOverride, GateEvent, GstInvoice, LeadStatus } from "@/types/kaldor";

type OpsTab = "floor" | "gate" | "billing" | "leads";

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
    updateLeadStatus,
  } = useKaldor();

  const [tab, setTab] = useState<OpsTab>("floor");
  const [note, setNote] = useState(state.floorNote);
  const [expireMins, setExpireMins] = useState(45);

  // QR Gate
  const [lookup, setLookup] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [lastEvent, setLastEvent] = useState<GateEvent | null>(null);
  const [scannerOn, setScannerOn] = useState(false);
  const [scanErr, setScanErr] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  // Billing
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open && scannerOn) {
      scannerRef.current?.stop().catch(() => undefined);
      setScannerOn(false);
    }
  }, [open, scannerOn]);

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
          const evt = checkInMember(decoded, "qr");
          setLastEvent(evt);
        },
        () => undefined
      );
    } catch {
      setScannerOn(false);
      setScanErr("Camera unavailable — use manual phone or member ID below.");
    }
  };

  const handleManualCheckIn = (reason?: string) => {
    if (!lookup.trim()) return;
    const evt = checkInMember(lookup, "manual", reason);
    setLastEvent(evt);
    if (!evt) return;
    if (evt.verdict === "allowed" || evt.verdict === "override") {
      setLookup("");
      setOverrideReason("");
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

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Staff & Owner Ops"
      subtitle="Unified club command"
      maxWidthClass="max-w-xl"
    >
      <div className="mb-6 flex flex-wrap gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
        {([
          { id: "floor", label: "Floor Status" },
          { id: "gate", label: "QR Gate" },
          { id: "billing", label: "UPI & GST" },
          { id: "leads", label: `Leads (${state.leads.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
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
        <div className="mb-4 rounded-xl border border-[var(--ok)]/25 bg-[var(--ok)]/8 px-4 py-2.5 text-xs text-[var(--ok)]">
          {notice}
        </div>
      ) : null}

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

            <div className="mt-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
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
        </div>
      ) : null}

      {tab === "gate" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ScanLine className="size-4 text-[var(--accent)]" /> Optical QR &amp; Lookup
            </div>
            <button
              type="button"
              onClick={() => void toggleScanner()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium"
            >
              {scannerOn ? <CameraOff className="size-3.5" /> : <Camera className="size-3.5" />}
              {scannerOn ? "Stop" : "Scan QR"}
            </button>
          </div>

          <div
            id="kaldor-qr-reader"
            className={scannerOn ? "overflow-hidden rounded-2xl border border-[var(--line)]" : "hidden"}
          />
          {scanErr ? <p className="text-xs text-[var(--warn)]">{scanErr}</p> : null}

          <div className="flex gap-2">
            <input
              type="text"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder="Member ID (KLD-104) or phone..."
              data-testid="ops-gate-input"
              className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={() => handleManualCheckIn()}
              data-testid="ops-gate-verify"
              className="cursor-pointer rounded-xl bg-[var(--ink)] px-4 py-2.5 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)]"
            >
              Verify
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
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
              className={`rounded-2xl border p-4 text-xs ${
                lastEvent.verdict === "allowed" || lastEvent.verdict === "override"
                  ? "border-[var(--ok)]/30 bg-[var(--ok)]/8 text-[var(--ok)]"
                  : lastEvent.verdict === "flag"
                    ? "border-[var(--warn)]/35 bg-[var(--warn)]/8 text-[var(--warn)]"
                    : "border-[var(--alert)]/35 bg-[var(--alert)]/8 text-[var(--alert)]"
              }`}
            >
              <p className="font-semibold uppercase tracking-wider">{lastEvent.verdict}</p>
              <p className="mt-1 text-sm text-[var(--ink)]">{lastEvent.memberName} ({lastEvent.memberCode})</p>
              <p className="mt-0.5 text-[var(--ink-muted)]">{lastEvent.note}</p>

              {(lastEvent.verdict === "denied" || lastEvent.verdict === "flag") ? (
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
                    onClick={() => handleManualCheckIn(overrideReason)}
                    className="cursor-pointer rounded-lg bg-[var(--warn)] px-3 py-1.5 text-xs font-medium text-[var(--surface)] disabled:opacity-40"
                  >
                    Override
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-2 border-t border-[var(--line)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">Recent entries</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {state.gateEvents.slice(0, 6).map((ge) => (
                <li key={ge.id} className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-[var(--ink)]">{ge.memberName}</p>
                    <p className="text-[var(--ink-muted)]">{ge.note}</p>
                  </div>
                  <span className="font-mono text-[10px] uppercase">{ge.verdict}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {tab === "billing" ? (
        <div className="flex flex-col gap-4">
          {state.payments.map((p) => {
            const invoice = state.invoices.find((i) => i.paymentId === p.id);
            return (
              <div key={p.id} className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{p.memberName} ({p.memberCode})</p>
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
      ) : null}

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
