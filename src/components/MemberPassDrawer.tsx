"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Bell, CheckCircle2, Circle, FileText, PauseCircle, Timer, Upload } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { formatInr, useKaldor } from "@/lib/kaldor-store";
import type { GstInvoice } from "@/types/kaldor";

type PassTab = "pass" | "training" | "billing";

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
    toggleTrainingItem,
    toggleWaitlist,
    submitPaymentProof,
    requestFreeze,
  } = useKaldor();

  const [tab, setTab] = useState<PassTab>("pass");
  const [restSeconds, setRestSeconds] = useState(0);
  const [planId, setPlanId] = useState(state.plans[1]?.id ?? state.plans[0].id);
  const [utr, setUtr] = useState("");
  const [upiHandle, setUpiHandle] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [billingMsg, setBillingMsg] = useState<string | null>(null);
  const [freezeNote, setFreezeNote] = useState("");
  const [freezeMsg, setFreezeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (restSeconds <= 0) return;
    const t = window.setTimeout(() => setRestSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [restSeconds]);

  const daysLeft = Math.max(
    0,
    Math.ceil((new Date(activeMember.validUntilIso).getTime() - Date.now()) / 86_400_000)
  );
  const memberInvoices = state.invoices.filter((i) => i.memberCode === activeMember.code);
  const qrValue = `KALDOR:${activeMember.code}:${activeMember.status}`;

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

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Member Pass"
      subtitle={`${activeMember.name} · ${activeMember.code}`}
      maxWidthClass="max-w-lg"
    >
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
          {/* Cream & Espresso Keycard */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--ink)] p-6 text-[var(--surface)] shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--brass)]">
                  Kaldor Athletic
                </p>
                <h3 className="font-display mt-1 text-3xl font-medium">{activeMember.name}</h3>
                <p className="tabular-nums-mono text-xs text-[var(--surface)]/70">
                  {activeMember.code} · {activeMember.planName}
                </p>
              </div>
              <span className="rounded-full border border-[var(--surface)]/20 px-3 py-1 text-[11px] font-medium capitalize text-[var(--surface)]">
                {activeMember.status}
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row">
              <div className="rounded-2xl bg-[var(--surface)] p-3.5 shadow-md">
                <QRCodeSVG value={qrValue} size={136} bgColor="#FFFCF8" fgColor="#1E1B18" level="M" />
              </div>
              <div className="flex flex-1 flex-col gap-3 text-center sm:text-left">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--surface)]/60">
                    Validity remaining
                  </p>
                  <p className="tabular-nums-mono mt-0.5 text-2xl font-medium">{daysLeft} days</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--surface)]/60">
                    Assigned time slot
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--brass)]">{activeMember.slot}</p>
                </div>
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
                {state.waitlistSubscribed ? "Alert active — we'll notify when Quiet" : "Notify me when it clears"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "training" ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/55 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Timer className="size-4 text-[var(--accent)]" />
              <span className="tabular-nums-mono">
                {restSeconds > 0 ? `${restSeconds}s rest` : "Rest timer"}
              </span>
            </div>
            <div className="flex gap-1.5">
              {[60, 90, 120].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRestSeconds(s)}
                  className="tabular-nums-mono cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs hover:border-[var(--accent)]"
                >
                  {s}s
                </button>
              ))}
            </div>
          </div>

          <ul className="flex flex-col gap-2.5">
            {state.training.map((item) => (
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
        </div>
      ) : null}

      {tab === "billing" ? (
        <div className="flex flex-col gap-6">
          <form onSubmit={handleUpiSubmit} className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5">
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
            {memberInvoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-xs">
                <div>
                  <p className="tabular-nums-mono font-semibold text-[var(--ink)]">{inv.invoiceNumber}</p>
                  <p className="text-[var(--ink-muted)]">{inv.planName} · {formatInr(inv.total, 2)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInvoice(inv)}
                  className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                >
                  View
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleFreeze} className="flex flex-col gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-5">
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
