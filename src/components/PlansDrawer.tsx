"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Pencil,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { formatInr, useKaldor } from "@/lib/kaldor-store";
import type { GstInvoice, MembershipPlan } from "@/types/kaldor";

type PlansTab = "billing" | "plans" | "import";

export function PlansDrawer({
  open,
  onClose,
  initialTab = "billing",
  onOpenInvoice,
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: PlansTab;
  onOpenInvoice: (inv: GstInvoice) => void;
}) {
  const {
    state,
    approvePayment,
    rejectPayment,
    savePlan,
    deletePlan,
    sendWhatsAppEvent,
  } = useKaldor();

  const [tab, setTab] = useState<PlansTab>(initialTab);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setNotice(null);
    }
  }, [open, initialTab]);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [csvResult, setCsvResult] = useState<{ rows: number; ready: number; issues: string[] } | null>(null);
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
    setNotice(
      editingPlanId
        ? `Updated tier "${planForm.name.trim()}" live on club page.`
        : `Added tier "${planForm.name.trim()}" live on club page.`
    );
    resetPlanForm();
  };

  const handleCsvCheck = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setCsvResult({ rows: 0, ready: 0, issues: ["CSV needs a header row and at least 1 member row."] });
        return;
      }
      const header = lines[0].toLowerCase();
      const issues: string[] = [];
      if (!header.includes("name")) issues.push("Missing 'name' column.");
      if (!header.includes("phone")) issues.push("Missing 'phone' column.");
      if (!header.includes("plan")) issues.push("Optional 'plan' column missing — defaults to All-Access.");
      const dataRows = lines.slice(1).length;
      setCsvResult({
        rows: dataRows,
        ready: issues.some((i) => i.startsWith("Missing 'name'") || i.startsWith("Missing 'phone'")) ? 0 : dataRows,
        issues,
      });
    };
    reader.readAsText(file);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Billing, Plans & Pilot"
      subtitle="Demo data · Redacted"
      maxWidthClass="max-w-2xl"
    >
      {/* 3 clean tabs */}
      <div className="mb-6 flex rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
        {([
          { id: "billing", label: "UPI & GST" },
          { id: "plans", label: "Plans CRUD" },
          { id: "import", label: "CSV Pilot Check" },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`plans-tab-${t.id}`}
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
          data-testid="plans-notice"
          className="mb-4 rounded-xl border border-[var(--ok)]/25 bg-[var(--ok)]/8 px-4 py-2.5 text-xs text-[var(--ok)]"
        >
          {notice}
        </div>
      ) : null}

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
              UPI Proof Queue (Idempotent RPC)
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
              {state.notifications.slice(0, 5).map((n) => (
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
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{n.message}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {tab === "plans" ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            {state.plans.map((pl) => (
              <div
                key={pl.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-3 text-xs"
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
              {editingPlanId ? "Edit Plan Tier" : "Add New Plan Tier (Syncs Live to Club Page)"}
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
      ) : null}

      {tab === "import" ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)]/50 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
              <FileSpreadsheet className="size-4 text-[var(--accent)]" /> 14-Day Migration Pilot · CSV Import Check
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
              Validate your existing member roster locally before migration. Files stay in your browser — nothing is uploaded during this dry-run check.
            </p>
            <p className="mt-2 font-mono text-[10px] text-[var(--brass)]">
              Expected columns: name, phone, plan, valid_until
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--ink)] px-4 py-2.5 text-xs font-medium text-[var(--surface)] hover:bg-[var(--accent)]">
              <Upload className="size-3.5" /> Choose Member CSV
              <input type="file" accept=".csv,text/csv" onChange={handleCsvCheck} className="hidden" />
            </label>
          </div>

          {csvResult ? (
            <div className="rounded-2xl border border-[var(--ok)]/30 bg-[var(--ok)]/8 p-4 text-xs">
              <p className="font-semibold text-[var(--ok)]">
                Dry-run complete: {csvResult.ready} of {csvResult.rows} member rows ready to import.
              </p>
              {csvResult.issues.length > 0 ? (
                <ul className="mt-2 list-disc pl-4 text-[var(--ink-muted)]">
                  {csvResult.issues.map((iss) => (
                    <li key={iss}>{iss}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  );
}
