"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@supabase/supabase-js";
import type {
  AccessSlot,
  FloorOverride,
  GateEvent,
  GstInvoice,
  KaldorState,
  LeadStatus,
  MemberProfile,
  MemberProgram,
  MembershipPlan,
  PaymentProof,
  ResolvedFloor,
  TrialLead,
  WhatsAppLog,
} from "@/types/kaldor";

const STORAGE_KEY = "kaldor-athletic-state-v2";

export function formatInr(amount: number, decimals = 0): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function calcGst(totalInclusive: number) {
  const taxable = Number((totalInclusive / 1.18).toFixed(2));
  const cgst = Number((taxable * 0.09).toFixed(2));
  const sgst = Number((totalInclusive - taxable - cgst).toFixed(2));
  return { taxableValue: taxable, cgst, sgst, total: Number(totalInclusive.toFixed(2)) };
}

function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function getIstHour(date: Date = new Date()): number {
  return (
    Number(
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        hour12: false,
      }).format(date)
    ) % 24
  );
}

export function mintDynamicQrToken(member: MemberProfile): { token: string; exp: number } {
  const nonce = Math.random().toString(36).slice(2, 10).toUpperCase();
  const exp = Math.floor(Date.now() / 1000) + 90;
  return { token: `KLD1.${member.code}.${nonce}.${exp}`, exp };
}

function makeSeedState(): KaldorState {
  const paidGst = calcGst(16500);
  const defaultSplit = {
    Mon: "Lower Strength",
    Tue: "Upper Hypertrophy",
    Wed: "Zone 2 & Mobility",
    Thu: "Posterior Chain",
    Fri: "Push Power",
    Sat: "Conditioning Deck",
    Sun: "Recovery Suite",
  };

  return {
    clubName: "KALDOR ATHLETIC",
    clubAddress: "14, Sector 11 Promenade, Gandhinagar, Gujarat 382011",
    clubGstin: "24AABCK8841E1Z2",
    capacity: 64,
    floorOverride: "auto",
    floorExpiresAt: null,
    floorNote: "Sunlit platforms open — three oak squat bays free this morning.",
    quietWindow: "11:00 AM – 4:00 PM IST",
    spaces: [
      {
        id: "weights",
        title: "Free Weights & Platforms",
        subtitle: "Oak lifting bays · Calibrated plates",
        description:
          "Six custom walnut-and-oak Olympic platforms with knurled power bars, matte urethane plates, and sunlit travertine walls engineered for focused, unhurried sets.",
        image: "/images/space-weights.jpg",
        currentAthletes: 7,
        capacity: 18,
        detail: "2–50 kg dumbbells · 6 platforms",
      },
      {
        id: "conditioning",
        title: "Conditioning Deck",
        subtitle: "Curved runners · Rowers · Natural light",
        description:
          "Non-motorized curved treadmills, timber rowers, and air bikes positioned directly beside floor-to-ceiling terrace windows overlooking olive trees.",
        image: "/images/space-conditioning.jpg",
        currentAthletes: 5,
        capacity: 16,
        detail: "Zone 2 & threshold deck · 16 stations",
      },
      {
        id: "recovery",
        title: "Mobility & Recovery",
        subtitle: "Slatted cedar · Cork & leather mats",
        description:
          "A hushed cedar-clad sanctuary for breathwork, joint restoration, and unhurried decompression between heavy training blocks.",
        image: "/images/space-recovery.jpg",
        currentAthletes: 3,
        capacity: 12,
        detail: "Stretch mats · Rollers · Herbal tea bar",
      },
      {
        id: "coaching",
        title: "Private Coaching",
        subtitle: "1:1 limestone bays · Dedicated coach",
        description:
          "Two secluded travertine suites outfitted with brass sconces, full barbell sets, and bespoke programming tailored to longevity and strength.",
        image: "/images/space-coaching.jpg",
        currentAthletes: 2,
        capacity: 6,
        detail: "1:4 max ratio · By reservation",
      },
    ],
    plans: [
      {
        id: "plan-offpeak",
        name: "Off-Peak",
        tagline: "Quiet midday access for unhurried sessions.",
        priceInr: 7900,
        durationDays: 90,
        accessWindow: "11:00 AM – 4:00 PM IST",
        ptCredits: 0,
        freezeDays: 7,
        perks: [
          "All 4 sunlit training spaces",
          "Digital QR keycard & towel service",
          "Locker, eucalyptus shower & tea bar",
          "7 complimentary freeze days",
        ],
      },
      {
        id: "plan-allaccess",
        name: "All-Access",
        tagline: "Unlimited hours across every studio bay.",
        priceInr: 16500,
        durationDays: 90,
        accessWindow: "05:30 AM – 10:30 PM IST",
        ptCredits: 2,
        freezeDays: 14,
        featured: true,
        perks: [
          "Unrestricted peak & off-peak entry",
          "2 Private Coaching credits included",
          "Waitlist clear alerts on Busy days",
          "14 freeze days · GST tax invoice",
        ],
      },
      {
        id: "plan-founders",
        name: "Founders Coaching",
        tagline: "Dedicated coach, priority bay & linen locker.",
        priceInr: 38500,
        durationDays: 180,
        accessWindow: "05:30 AM – 10:30 PM IST",
        ptCredits: 12,
        freezeDays: 30,
        perks: [
          "Unlimited all-hours access",
          "12 Private Coaching sessions",
          "Weekly strength & mobility programming",
          "Personal linen locker · 30 freeze days",
        ],
      },
    ],
    members: [
      {
        id: "mem-1",
        code: "KLD-104",
        name: "Anaya Patel",
        phone: "+91 98250 44120",
        planName: "All-Access",
        slot: "All Hours",
        status: "active",
        validUntilIso: addDaysIso(48),
        ptCreditsRemaining: 2,
        complianceStreak: 18,
      },
      {
        id: "mem-2",
        code: "KLD-112",
        name: "Devansh Shah",
        phone: "+91 98981 77234",
        planName: "Off-Peak",
        slot: "Off-Peak (11:00–16:00)",
        status: "active",
        validUntilIso: addDaysIso(21),
        ptCreditsRemaining: 1,
        complianceStreak: 12,
      },
      {
        id: "mem-3",
        code: "KLD-119",
        name: "Rhea Mehta",
        phone: "+91 97240 61882",
        planName: "All-Access",
        slot: "Morning (05:30–11:00)",
        status: "overdue",
        validUntilIso: addDaysIso(-3),
        ptCreditsRemaining: 1,
        complianceStreak: 5,
      },
    ],
    activeMemberId: "mem-1",
    programs: [
      {
        memberId: "mem-1",
        title: "Lower Strength & Tempo",
        exercises: [
          { id: "tr-1", name: "Tempo Back Squat (3-1-1)", prescription: "4 × 5 · 75% 1RM", restSec: 150, done: true },
          { id: "tr-2", name: "Romanian Deadlift", prescription: "3 × 8 · Smooth eccentric", restSec: 120, done: false },
          { id: "tr-3", name: "Single-Arm Kettlebell Row", prescription: "3 × 10 / side", restSec: 75, done: false },
          { id: "tr-4", name: "Curved Treadmill Zone 2 Walk", prescription: "12 min · Nasal breathing", restSec: 60, done: false },
        ],
        diet: [
          { id: "d-1", meal: "Morning Fuel", detail: "Sourdough toast, 3 eggs, black coffee", proteinG: 26, done: true },
          { id: "d-2", meal: "Post-Training", detail: "Whey isolate + banana + sea salt", proteinG: 32, done: false },
          { id: "d-3", meal: "Lunch", detail: "Grilled paneer bowl, millet & herbs", proteinG: 38, done: false },
          { id: "d-4", meal: "Dinner", detail: "Herb-roasted chicken / tofu & greens", proteinG: 44, done: false },
        ],
        macros: { protein: 140, carbs: 215, fats: 58 },
        weeklySplit: defaultSplit,
      },
      {
        memberId: "mem-2",
        title: "Upper Balance & Mobility",
        exercises: [
          { id: "tr-21", name: "Incline Dumbbell Press", prescription: "4 × 8 · Controlled pause", restSec: 120, done: false },
          { id: "tr-22", name: "Chest-Supported Row", prescription: "3 × 10", restSec: 90, done: false },
          { id: "tr-23", name: "Thoracic Rotation Flow", prescription: "2 × 8 / side", restSec: 45, done: true },
        ],
        diet: [
          { id: "d-21", meal: "Midday Meal", detail: "Dal chilla + hung curd", proteinG: 30, done: true },
          { id: "d-22", meal: "Evening Plate", detail: "Grilled fish / tempeh + roasted roots", proteinG: 42, done: false },
        ],
        macros: { protein: 155, carbs: 230, fats: 62 },
        weeklySplit: defaultSplit,
      },
      {
        memberId: "mem-3",
        title: "Strength Foundation",
        exercises: [
          { id: "tr-31", name: "Goblet Squat", prescription: "3 × 10", restSec: 90, done: false },
          { id: "tr-32", name: "Trap Bar Deadlift", prescription: "3 × 6", restSec: 120, done: false },
        ],
        diet: [{ id: "d-31", meal: "Balanced Plate", detail: "Greek yogurt bowl + berries", proteinG: 24, done: false }],
        macros: { protein: 120, carbs: 185, fats: 50 },
        weeklySplit: defaultSplit,
      },
    ],
    payments: [
      {
        id: "pay-1",
        memberId: "mem-3",
        memberName: "Rhea Mehta",
        memberCode: "KLD-119",
        planId: "plan-allaccess",
        planName: "All-Access",
        amountInr: 16500,
        utr: "436108294712",
        upiHandle: "rhea.mehta@okaxis",
        screenshotDataUrl: null,
        status: "pending",
        createdAt: hoursAgoIso(1),
      },
      {
        id: "pay-2",
        memberId: "mem-1",
        memberName: "Anaya Patel",
        memberCode: "KLD-104",
        planId: "plan-allaccess",
        planName: "All-Access",
        amountInr: 16500,
        utr: "435902117843",
        upiHandle: "anaya.p@okhdfcbank",
        screenshotDataUrl: null,
        status: "approved",
        createdAt: addDaysIso(-12),
        approvedAt: addDaysIso(-12),
      },
    ],
    invoices: [
      {
        id: "inv-1",
        invoiceNumber: "KLD-202612-0041",
        paymentId: "pay-2",
        clubName: "KALDOR ATHLETIC",
        clubGstin: "24AABCK8841E1Z2",
        clubAddress: "14, Sector 11 Promenade, Gandhinagar, Gujarat 382011",
        memberName: "Anaya Patel",
        memberCode: "KLD-104",
        memberPhone: "+91 98250 44120",
        planName: "All-Access",
        utr: "435902117843",
        taxableValue: paidGst.taxableValue,
        cgst: paidGst.cgst,
        sgst: paidGst.sgst,
        total: paidGst.total,
        issuedAt: addDaysIso(-12),
      },
    ],
    leads: [
      {
        id: "lead-1",
        name: "Kabir Deshmukh",
        phone: "+91 98245 33910",
        preferredSlot: "Morning (05:30–11:00)",
        planInterest: "All-Access",
        status: "New",
        createdAt: hoursAgoIso(2),
      },
      {
        id: "lead-2",
        name: "Mira Joshi",
        phone: "+91 99090 12456",
        preferredSlot: "Off-Peak (11:00–16:00)",
        planInterest: "Off-Peak",
        status: "Trial Booked",
        createdAt: hoursAgoIso(18),
      },
    ],
    gateEvents: [
      { id: "ge-1", memberName: "Anaya Patel", memberCode: "KLD-104", zone: "Free Weights & Platforms", verdict: "allowed", note: "Active All-Access pass verified", method: "qr", timestamp: hoursAgoIso(0.4) },
      { id: "ge-2", memberName: "Devansh Shah", memberCode: "KLD-112", zone: "Conditioning Deck", verdict: "allowed", note: "Quiet window check-in", method: "qr", timestamp: hoursAgoIso(1.5) },
      { id: "ge-3", memberName: "Anaya Patel", memberCode: "KLD-104", zone: "Mobility & Recovery", verdict: "allowed", note: "Morning session", method: "qr", timestamp: hoursAgoIso(5) },
      { id: "ge-4", memberName: "Devansh Shah", memberCode: "KLD-112", zone: "Free Weights & Platforms", verdict: "allowed", note: "Manual lookup", method: "manual", timestamp: hoursAgoIso(6) },
      { id: "ge-5", memberName: "Rhea Mehta", memberCode: "KLD-119", zone: "Private Coaching", verdict: "override", note: "Owner override: grace while UPI settles", method: "manual", timestamp: hoursAgoIso(8) },
    ],
    auditLogs: [
      { id: "aud-1", action: "CHECKIN_OVERRIDE", detail: "Rhea Mehta (KLD-119) admitted during UPI grace window", timestamp: hoursAgoIso(8) },
      { id: "aud-2", action: "PAYMENT_APPROVED", detail: "Issued GST invoice KLD-202612-0041 for Anaya Patel (₹16,500)", timestamp: addDaysIso(-12) },
    ],
    notifications: [
      {
        id: "wa-1",
        eventType: "renewal_7d",
        recipientName: "Devansh Shah",
        recipientPhone: "+91 98981 77234",
        message: "Warm reminder: your Off-Peak pass at Kaldor Athletic has 21 days remaining.",
        mode: "stub",
        timestamp: hoursAgoIso(4),
      },
    ],
    waitlistSubscribed: false,
  };
}

export interface ComputedFloor {
  resolved: ResolvedFloor;
  label: "Quiet" | "Busy" | "Full";
  liveCount: number;
  capacity: number;
  note: string;
  quietWindow: string;
  expiresAt: string | null;
}

interface KaldorContextValue {
  state: KaldorState;
  floor: ComputedFloor;
  activeMember: MemberProfile;
  activeProgram: MemberProgram;
  setActiveMemberId: (id: string) => void;
  setFloorStatus: (override: FloorOverride, expiresMins: number | null, note: string) => void;
  addLead: (input: { name: string; phone: string; preferredSlot: AccessSlot; planInterest?: string }) => TrialLead;
  updateLeadStatus: (leadId: string, status: LeadStatus) => void;
  toggleTrainingItem: (id: string) => void;
  toggleDietItem: (id: string) => void;
  toggleWaitlist: () => void;
  submitPaymentProof: (input: { planId: string; utr: string; upiHandle: string; screenshotDataUrl: string | null }) => { ok: boolean; error?: string };
  approvePayment: (paymentId: string) => { alreadyApproved: boolean; invoice?: GstInvoice };
  rejectPayment: (paymentId: string, reason: string) => void;
  savePlan: (plan: Omit<MembershipPlan, "id"> & { id?: string }) => void;
  deletePlan: (planId: string) => void;
  requestFreeze: (note: string) => void;
  assignSlot: (memberId: string, slot: AccessSlot) => void;
  deductPtCredit: (memberId: string) => void;
  saveProgram: (program: MemberProgram) => void;
  sendWhatsAppEvent: (eventType: WhatsAppLog["eventType"], name: string, phone: string, message: string) => void;
  checkInMember: (
    lookup: string,
    method: GateEvent["method"],
    zone?: string,
    overrideReason?: string
  ) => GateEvent | null;
}

const KaldorContext = createContext<KaldorContextValue | null>(null);

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export function KaldorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KaldorState>(makeSeedState);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as KaldorState;
        if (parsed?.clubName && Array.isArray(parsed.programs)) setState(parsed);
      }
    } catch {
      // keep seed
    }

    const sb = getSupabase();
    if (!sb) return;
    const ch = sb.channel("kaldor-sync-live").subscribe();
    return () => {
      void sb.removeChannel(ch);
    };
  }, []);

  const persist = useCallback((next: KaldorState) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      const bc = new BroadcastChannel("kaldor-sync-v2");
      bc.postMessage({ at: Date.now() });
      bc.close();
    } catch {
      // ignore quota errors
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const bc = new BroadcastChannel("kaldor-sync-v2");
    bc.onmessage = () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) setState(JSON.parse(saved) as KaldorState);
      } catch {
        // ignore
      }
    };
    return () => bc.close();
  }, []);

  const withAudit = (prev: KaldorState, action: string, detail: string) => [
    { id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, action, detail, timestamp: new Date().toISOString() },
    ...prev.auditLogs,
  ];

  const makeWaLog = (
    eventType: WhatsAppLog["eventType"],
    recipientName: string,
    recipientPhone: string,
    message: string
  ): WhatsAppLog => ({
    id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    eventType,
    recipientName,
    recipientPhone,
    message,
    mode: "stub",
    timestamp: new Date().toISOString(),
  });

  const floor = useMemo<ComputedFloor>(() => {
    const expired =
      state.floorOverride !== "auto" &&
      state.floorExpiresAt &&
      new Date(state.floorExpiresAt).getTime() <= Date.now();
    const effective = expired ? "auto" : state.floorOverride;
    const baseAthletes = state.spaces.reduce((sum, s) => sum + s.currentAthletes, 0);

    if (effective === "full") {
      return {
        resolved: "full",
        label: "Full",
        liveCount: state.capacity,
        capacity: state.capacity,
        note: state.floorNote || "At capacity — tap Notify Me to receive a quiet-floor alert.",
        quietWindow: state.quietWindow,
        expiresAt: state.floorExpiresAt,
      };
    }
    if (effective === "busy") {
      return {
        resolved: "busy",
        label: "Busy",
        liveCount: Math.max(baseAthletes, Math.round(state.capacity * 0.78)),
        capacity: state.capacity,
        note: state.floorNote || "Lively hour across platforms. Recovery remains calm.",
        quietWindow: state.quietWindow,
        expiresAt: state.floorExpiresAt,
      };
    }
    return {
      resolved: "quiet",
      label: "Quiet",
      liveCount: baseAthletes,
      capacity: state.capacity,
      note: state.floorNote,
      quietWindow: state.quietWindow,
      expiresAt: null,
    };
  }, [state]);

  const activeMember = useMemo(
    () => state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0],
    [state.members, state.activeMemberId]
  );

  const activeProgram = useMemo(
    () => state.programs.find((p) => p.memberId === activeMember.id) ?? state.programs[0],
    [state.programs, activeMember.id]
  );

  const setActiveMemberId = useCallback(
    (id: string) => persist({ ...state, activeMemberId: id }),
    [persist, state]
  );

  const setFloorStatus = useCallback(
    (override: FloorOverride, expiresMins: number | null, note: string) => {
      const expiresAt =
        override !== "auto" && expiresMins ? new Date(Date.now() + expiresMins * 60_000).toISOString() : null;
      const clearedFromBusy = state.floorOverride !== "auto" && override === "auto" && state.waitlistSubscribed;
      const extraWa = clearedFromBusy
        ? [
            makeWaLog(
              "floor_cleared",
              activeMember.name,
              activeMember.phone,
              "Floor is Quiet again at Kaldor Athletic — oak platforms are open."
            ),
          ]
        : [];
      persist({
        ...state,
        floorOverride: override,
        floorExpiresAt: expiresAt,
        floorNote: note.trim(),
        waitlistSubscribed: override === "auto" ? false : state.waitlistSubscribed,
        auditLogs: withAudit(state, "FLOOR_STATUS", `Set floor to ${override.toUpperCase()}${expiresMins && override !== "auto" ? ` (${expiresMins}m)` : ""}`),
        notifications: [...extraWa, ...state.notifications],
      });
    },
    [activeMember.name, activeMember.phone, persist, state]
  );

  const addLead = useCallback(
    (input: { name: string; phone: string; preferredSlot: AccessSlot; planInterest?: string }) => {
      const lead: TrialLead = {
        id: `lead-${Date.now()}`,
        name: input.name.trim(),
        phone: input.phone.trim(),
        preferredSlot: input.preferredSlot,
        planInterest: input.planInterest,
        status: "New",
        createdAt: new Date().toISOString(),
      };
      persist({
        ...state,
        leads: [lead, ...state.leads],
        notifications: [
          makeWaLog("trial_lead", lead.name, lead.phone, `Trial pass reserved (${lead.preferredSlot}) at Kaldor Athletic.`),
          ...state.notifications,
        ],
        auditLogs: withAudit(state, "LEAD_CREATED", `Trial pass reserved for ${lead.name}`),
      });
      return lead;
    },
    [persist, state]
  );

  const updateLeadStatus = useCallback(
    (leadId: string, status: LeadStatus) => {
      persist({
        ...state,
        leads: state.leads.map((l) => (l.id === leadId ? { ...l, status } : l)),
      });
    },
    [persist, state]
  );

  const toggleTrainingItem = useCallback(
    (id: string) => {
      persist({
        ...state,
        programs: state.programs.map((prog) =>
          prog.memberId === activeMember.id
            ? { ...prog, exercises: prog.exercises.map((e) => (e.id === id ? { ...e, done: !e.done } : e)) }
            : prog
        ),
      });
    },
    [activeMember.id, persist, state]
  );

  const toggleDietItem = useCallback(
    (id: string) => {
      persist({
        ...state,
        programs: state.programs.map((prog) =>
          prog.memberId === activeMember.id
            ? { ...prog, diet: prog.diet.map((d) => (d.id === id ? { ...d, done: !d.done } : d)) }
            : prog
        ),
      });
    },
    [activeMember.id, persist, state]
  );

  const toggleWaitlist = useCallback(() => {
    persist({ ...state, waitlistSubscribed: !state.waitlistSubscribed });
  }, [persist, state]);

  const submitPaymentProof = useCallback(
    (input: { planId: string; utr: string; upiHandle: string; screenshotDataUrl: string | null }) => {
      const utrClean = input.utr.trim().toUpperCase();
      if (state.payments.some((p) => p.utr.toUpperCase() === utrClean)) {
        return { ok: false, error: "This UTR number has already been submitted." };
      }
      const plan = state.plans.find((p) => p.id === input.planId);
      if (!plan) return { ok: false, error: "Selected plan not found." };
      const proof: PaymentProof = {
        id: `pay-${Date.now()}`,
        memberId: activeMember.id,
        memberName: activeMember.name,
        memberCode: activeMember.code,
        planId: plan.id,
        planName: plan.name,
        amountInr: plan.priceInr,
        utr: utrClean,
        upiHandle: input.upiHandle.trim() || "—",
        screenshotDataUrl: input.screenshotDataUrl,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      persist({ ...state, payments: [proof, ...state.payments] });
      return { ok: true };
    },
    [activeMember, persist, state]
  );

  const approvePayment = useCallback(
    (paymentId: string) => {
      const existing = state.payments.find((p) => p.id === paymentId);
      if (!existing) return { alreadyApproved: false };
      if (existing.status === "approved") {
        return { alreadyApproved: true, invoice: state.invoices.find((i) => i.paymentId === existing.id) };
      }
      const plan = state.plans.find((p) => p.id === existing.planId);
      const member = state.members.find((m) => m.id === existing.memberId);
      const gst = calcGst(existing.amountInr);
      const seq = String(state.invoices.length + 41).padStart(4, "0");
      const invoice: GstInvoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber: `KLD-202612-${seq}`,
        paymentId: existing.id,
        clubName: state.clubName,
        clubGstin: state.clubGstin,
        clubAddress: state.clubAddress,
        memberName: existing.memberName,
        memberCode: existing.memberCode,
        memberPhone: member?.phone ?? "",
        planName: existing.planName,
        utr: existing.utr,
        taxableValue: gst.taxableValue,
        cgst: gst.cgst,
        sgst: gst.sgst,
        total: gst.total,
        issuedAt: new Date().toISOString(),
      };

      const nextMembers = state.members.map((m) => {
        if (m.id !== existing.memberId) return m;
        const base = Math.max(Date.now(), new Date(m.validUntilIso).getTime());
        return {
          ...m,
          status: "active" as const,
          planName: existing.planName,
          validUntilIso: new Date(base + (plan?.durationDays ?? 90) * 86_400_000).toISOString(),
          ptCreditsRemaining: m.ptCreditsRemaining + (plan?.ptCredits ?? 0),
        };
      });

      persist({
        ...state,
        payments: state.payments.map((p) =>
          p.id === paymentId ? { ...p, status: "approved", approvedAt: new Date().toISOString() } : p
        ),
        invoices: [invoice, ...state.invoices],
        members: nextMembers,
        auditLogs: withAudit(state, "PAYMENT_APPROVED", `Approved UTR ${existing.utr} → ${invoice.invoiceNumber}`),
        notifications: [
          makeWaLog(
            "payment_approved",
            existing.memberName,
            member?.phone ?? "",
            `Payment verified (UTR ${existing.utr}). Invoice ${invoice.invoiceNumber} issued & pass active.`
          ),
          ...state.notifications,
        ],
      });
      return { alreadyApproved: false, invoice };
    },
    [persist, state]
  );

  const rejectPayment = useCallback(
    (paymentId: string, reason: string) => {
      persist({
        ...state,
        payments: state.payments.map((p) =>
          p.id === paymentId ? { ...p, status: "rejected", rejectReason: reason.trim() } : p
        ),
        auditLogs: withAudit(state, "PAYMENT_REJECTED", `Rejected proof ${paymentId}: ${reason.trim()}`),
      });
    },
    [persist, state]
  );

  const savePlan = useCallback(
    (plan: Omit<MembershipPlan, "id"> & { id?: string }) => {
      if (plan.id) {
        persist({
          ...state,
          plans: state.plans.map((p) => (p.id === plan.id ? { ...p, ...plan, id: p.id } : p)),
          auditLogs: withAudit(state, "PLAN_UPDATED", `Updated tier ${plan.name} (${formatInr(plan.priceInr)})`),
        });
      } else {
        const created: MembershipPlan = { ...plan, id: `plan-${Date.now()}` };
        persist({
          ...state,
          plans: [...state.plans, created],
          auditLogs: withAudit(state, "PLAN_CREATED", `Created tier ${plan.name} (${formatInr(plan.priceInr)})`),
        });
      }
    },
    [persist, state]
  );

  const deletePlan = useCallback(
    (planId: string) => {
      persist({
        ...state,
        plans: state.plans.filter((p) => p.id !== planId),
        auditLogs: withAudit(state, "PLAN_DELETED", `Removed tier ${planId}`),
      });
    },
    [persist, state]
  );

  const requestFreeze = useCallback(
    (note: string) => {
      persist({
        ...state,
        members: state.members.map((m) =>
          m.id === activeMember.id ? { ...m, freezeRequested: true, freezeNote: note.trim() } : m
        ),
        auditLogs: withAudit(state, "FREEZE_REQUESTED", `${activeMember.code}: ${note.trim()}`),
      });
    },
    [activeMember.code, activeMember.id, persist, state]
  );

  const assignSlot = useCallback(
    (memberId: string, slot: AccessSlot) => {
      const m = state.members.find((x) => x.id === memberId);
      persist({
        ...state,
        members: state.members.map((x) => (x.id === memberId ? { ...x, slot } : x)),
        auditLogs: withAudit(state, "SLOT_ASSIGNED", `${m?.code ?? memberId} → ${slot}`),
      });
    },
    [persist, state]
  );

  const deductPtCredit = useCallback(
    (memberId: string) => {
      const m = state.members.find((x) => x.id === memberId);
      if (!m || m.ptCreditsRemaining <= 0) return;
      persist({
        ...state,
        members: state.members.map((x) =>
          x.id === memberId ? { ...x, ptCreditsRemaining: x.ptCreditsRemaining - 1 } : x
        ),
        auditLogs: withAudit(state, "PT_DEDUCTED", `${m.code}: 1 PT credit deducted (${m.ptCreditsRemaining - 1} left)`),
      });
    },
    [persist, state]
  );

  const saveProgram = useCallback(
    (program: MemberProgram) => {
      const exists = state.programs.some((p) => p.memberId === program.memberId);
      persist({
        ...state,
        programs: exists
          ? state.programs.map((p) => (p.memberId === program.memberId ? program : p))
          : [...state.programs, program],
        auditLogs: withAudit(state, "PROGRAM_SYNCED", `Updated training, macros & split for ${program.memberId}`),
      });
    },
    [persist, state]
  );

  const sendWhatsAppEvent = useCallback(
    (eventType: WhatsAppLog["eventType"], name: string, phone: string, message: string) => {
      persist({
        ...state,
        notifications: [makeWaLog(eventType, name, phone, message), ...state.notifications],
      });
    },
    [persist, state]
  );

  const checkInMember = useCallback(
    (lookup: string, method: GateEvent["method"], zone = "Free Weights & Platforms", overrideReason?: string) => {
      const raw = lookup.trim();
      let nonce: string | undefined;
      if (raw.startsWith("KLD1.")) {
        const parts = raw.split(".");
        nonce = parts[2];
        if (nonce && state.gateEvents.some((e) => e.nonce === nonce)) {
          const replay: GateEvent = {
            id: `ge-${Date.now()}`,
            memberName: "Replay Blocked",
            memberCode: parts[1] ?? "KLD",
            zone,
            nonce,
            verdict: "replay_blocked",
            note: "Duplicate QR nonce rejected — refresh pass keycard.",
            method,
            timestamp: new Date().toISOString(),
          };
          persist({ ...state, gateEvents: [replay, ...state.gateEvents] });
          return replay;
        }
      }

      const q = raw.toLowerCase();
      const member = state.members.find(
        (m) =>
          q.includes(m.code.toLowerCase()) ||
          m.phone.replace(/\s+/g, "").includes(q.replace(/\s+/g, "")) ||
          m.name.toLowerCase().includes(q)
      );
      if (!member) return null;

      const isOverdue = member.status === "overdue" || new Date(member.validUntilIso).getTime() < Date.now();
      const hourIst = getIstHour();
      const isOffPeakMismatch = member.slot.startsWith("Off-Peak") && (hourIst < 11 || hourIst >= 16);

      let verdict: GateEvent["verdict"] = "allowed";
      let note = "Verified entry granted";
      if (isOverdue || isOffPeakMismatch) {
        if (overrideReason?.trim()) {
          verdict = "override";
          note = `Owner override: ${overrideReason.trim()}`;
        } else {
          verdict = isOverdue ? "denied" : "flag";
          note = isOverdue
            ? "Membership overdue — settle renewal or log override reason."
            : "Off-peak slot mismatch — log override reason to admit.";
        }
      }

      const evt: GateEvent = {
        id: `ge-${Date.now()}`,
        memberName: member.name,
        memberCode: member.code,
        zone,
        nonce,
        verdict,
        note,
        method,
        timestamp: new Date().toISOString(),
      };
      persist({
        ...state,
        gateEvents: [evt, ...state.gateEvents],
        auditLogs:
          verdict === "override" || verdict === "denied"
            ? withAudit(state, `CHECKIN_${verdict.toUpperCase()}`, `${member.code}: ${note}`)
            : state.auditLogs,
      });
      return evt;
    },
    [persist, state]
  );

  return (
    <KaldorContext.Provider
      value={{
        state,
        floor,
        activeMember,
        activeProgram,
        setActiveMemberId,
        setFloorStatus,
        addLead,
        updateLeadStatus,
        toggleTrainingItem,
        toggleDietItem,
        toggleWaitlist,
        submitPaymentProof,
        approvePayment,
        rejectPayment,
        savePlan,
        deletePlan,
        requestFreeze,
        assignSlot,
        deductPtCredit,
        saveProgram,
        sendWhatsAppEvent,
        checkInMember,
      }}
    >
      {children}
    </KaldorContext.Provider>
  );
}

export function useKaldor() {
  const ctx = useContext(KaldorContext);
  if (!ctx) throw new Error("useKaldor must be used inside KaldorProvider");
  return ctx;
}
