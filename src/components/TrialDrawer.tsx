"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { useKaldor } from "@/lib/kaldor-store";
import type { AccessSlot, TrialLead } from "@/types/kaldor";

const SLOTS: AccessSlot[] = [
  "Morning (05:30–11:00)",
  "Off-Peak (11:00–16:00)",
  "Evening (16:00–21:30)",
  "All Hours",
];

interface TrialDrawerProps {
  open: boolean;
  onClose: () => void;
  planInterest?: string;
}

export function TrialDrawer({ open, onClose, planInterest }: TrialDrawerProps) {
  const { addLead } = useKaldor();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [slot, setSlot] = useState<AccessSlot>("Morning (05:30–11:00)");
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TrialLead | null>(null);

  const handleClose = () => {
    setError(null);
    setReceipt(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 8) {
      setError("Please enter a valid phone number.");
      return;
    }
    setError(null);
    const lead = addLead({ name, phone, preferredSlot: slot, planInterest });
    setReceipt(lead);
    setName("");
    setPhone("");
  };

  return (
    <Drawer
      open={open}
      onClose={handleClose}
      title="Book a Trial Pass"
      subtitle="Complimentary first visit"
      maxWidthClass="max-w-md"
    >
      {receipt ? (
        <div
          data-testid="trial-receipt"
          className="rounded-2xl border border-[var(--ok)]/25 bg-[var(--ok)]/6 p-6"
        >
          <div className="flex items-center gap-2.5 text-[var(--ok)]">
            <CheckCircle2 className="size-5" />
            <span className="text-sm font-semibold">Trial pass reserved</span>
          </div>
          <p className="font-display mt-3 text-2xl font-medium text-[var(--ink)]">
            We look forward to welcoming you, {receipt.name}.
          </p>
          <div className="mt-5 flex flex-col gap-2 border-t border-[var(--line)] pt-4 text-xs text-[var(--ink-muted)]">
            <div className="flex justify-between">
              <span>Preferred window</span>
              <span className="font-medium text-[var(--ink)]">{receipt.preferredSlot}</span>
            </div>
            <div className="flex justify-between">
              <span>Phone</span>
              <span className="tabular-nums-mono text-[var(--ink)]">{receipt.phone}</span>
            </div>
            {receipt.planInterest ? (
              <div className="flex justify-between">
                <span>Plan noted</span>
                <span className="font-medium text-[var(--accent)]">{receipt.planInterest}</span>
              </div>
            ) : null}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[var(--ink-muted)]">
            Your visit is logged at the front desk. Reception will call to confirm your preferred window.
          </p>
          <p className="font-hand mt-3 text-2xl text-[var(--accent)]">
            See you on the floor — Arjun
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="mt-6 w-full cursor-pointer rounded-full bg-[var(--ink)] py-3 text-xs font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            Return to club
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            Reserve a quiet, unhurried first session across all four sunlit bays. Towels, lockers, and herbal tea are prepared on arrival.
          </p>

          {planInterest ? (
            <div className="rounded-xl border border-[var(--brass)]/35 bg-[var(--surface-alt)]/60 px-4 py-2.5 text-xs text-[var(--ink)]">
              Selected tier: <span className="font-semibold text-[var(--accent)]">{planInterest}</span>
            </div>
          ) : null}

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ink)]">Full name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Mehta"
              data-testid="trial-name-input"
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--accent)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ink)]">Phone number</span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ••••• 00000"
              data-testid="trial-phone-input"
              className="tabular-nums-mono rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--accent)]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ink)]">Preferred slot</span>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as AccessSlot)}
              className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--accent)]"
            >
              {SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          {error ? (
            <p className="rounded-xl border border-[var(--alert)]/30 bg-[var(--alert)]/8 px-3.5 py-2 text-xs text-[var(--alert)]">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            data-testid="trial-submit-btn"
            className="mt-2 w-full cursor-pointer rounded-full bg-[var(--ink)] py-3.5 text-sm font-medium text-[var(--surface)] transition-colors hover:bg-[var(--accent)]"
          >
            Confirm trial pass
          </button>
        </form>
      )}
    </Drawer>
  );
}
