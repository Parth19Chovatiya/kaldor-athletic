"use client";

import { useEffect } from "react";
import { Printer, X } from "lucide-react";
import { formatInr } from "@/lib/kaldor-store";
import type { GstInvoice } from "@/types/kaldor";

export function InvoicePrintView({
  invoice,
  onClose,
}: {
  invoice: GstInvoice | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!invoice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(invoice.issuedAt));

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1E1B18]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`GST Tax Invoice ${invoice.invoiceNumber}`}
      onClick={onClose}
    >
      <div
        className="print-only-invoice relative max-h-[90svh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 text-[var(--ink)] shadow-2xl sm:p-10"
        onClick={(e) => e.stopPropagation()}
        data-testid="gst-invoice-view"
      >
        <div className="no-print mb-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)]"
          >
            <Printer className="size-3.5" /> Print / PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--bg)]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] pb-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--accent)]">
              Tax Invoice · Original for Recipient · Redacted Demo
            </p>
            <h3 className="font-display mt-1 text-3xl font-medium tracking-tight">{invoice.clubName}</h3>
            <p className="mt-1 max-w-xs text-xs text-[var(--ink-muted)]">{invoice.clubAddress}</p>
            <p className="tabular-nums-mono mt-1 text-xs text-[var(--ink)]">GSTIN: {invoice.clubGstin}</p>
          </div>
          <span className="self-start rounded-full border border-[var(--ok)] px-4 py-1 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[var(--ok)]">
            PAID
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Billed To</p>
            <p className="mt-1 text-sm font-semibold">{invoice.memberName}</p>
            <p className="tabular-nums-mono mt-0.5 text-[var(--ink-muted)]">
              {invoice.memberCode} · {invoice.memberPhone}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Invoice Details</p>
            <p className="tabular-nums-mono mt-1 text-sm font-semibold">{invoice.invoiceNumber}</p>
            <p className="tabular-nums-mono mt-0.5 text-[var(--ink-muted)]">Issued: {dateLabel}</p>
            <p className="tabular-nums-mono mt-0.5 text-[var(--ink-muted)]">UTR: {invoice.utr}</p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-5 text-sm">
          <div className="flex justify-between border-b border-[var(--line)] pb-3 font-medium">
            <span>{invoice.planName} Membership (SAC 999723)</span>
            <span className="tabular-nums-mono">{formatInr(invoice.taxableValue, 2)}</span>
          </div>
          <div className="mt-3 flex justify-between text-xs text-[var(--ink-muted)]">
            <span>CGST (9%)</span>
            <span className="tabular-nums-mono">{formatInr(invoice.cgst, 2)}</span>
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-[var(--ink-muted)]">
            <span>SGST (9%)</span>
            <span className="tabular-nums-mono">{formatInr(invoice.sgst, 2)}</span>
          </div>
          <div className="mt-4 flex justify-between border-t border-[var(--line)] pt-3 text-base font-semibold">
            <span>Total Paid (GST Inclusive)</span>
            <span className="tabular-nums-mono text-[var(--ok)]">{formatInr(invoice.total, 2)}</span>
          </div>
        </div>

        <p className="mt-5 text-[11px] text-[var(--ink-muted)]">
          This is an immutable computer-generated GST invoice snapshot issued upon UPI payment verification.
        </p>
      </div>
    </div>
  );
}
