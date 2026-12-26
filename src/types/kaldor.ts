export type FloorOverride = "auto" | "busy" | "full";
export type ResolvedFloor = "quiet" | "busy" | "full";
export type LeadStatus = "New" | "Trial Booked" | "Converted";
export type PaymentStatus = "pending" | "approved" | "rejected";
export type AccessSlot = "Off-Peak (11:00–16:00)" | "Morning (05:30–11:00)" | "Evening (16:00–21:30)" | "All Hours";

export interface ClubSpace {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  currentAthletes: number;
  capacity: number;
  detail: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  tagline: string;
  priceInr: number;
  durationDays: number;
  accessWindow: string;
  ptCredits: number;
  freezeDays: number;
  featured?: boolean;
  perks: string[];
}

export interface MemberProfile {
  id: string;
  code: string;
  name: string;
  phone: string;
  planName: string;
  slot: AccessSlot;
  status: "active" | "overdue" | "frozen";
  validUntilIso: string;
  ptCreditsRemaining: number;
  freezeRequested?: boolean;
  freezeNote?: string;
}

export interface TrainingSetItem {
  id: string;
  name: string;
  prescription: string;
  restSec: number;
  done: boolean;
}

export interface PaymentProof {
  id: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  planId: string;
  planName: string;
  amountInr: number;
  utr: string;
  upiHandle: string;
  screenshotDataUrl: string | null;
  status: PaymentStatus;
  rejectReason?: string;
  createdAt: string;
  approvedAt?: string;
}

export interface GstInvoice {
  id: string;
  invoiceNumber: string;
  paymentId: string;
  clubName: string;
  clubGstin: string;
  clubAddress: string;
  memberName: string;
  memberCode: string;
  memberPhone: string;
  planName: string;
  utr: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  total: number;
  issuedAt: string;
}

export interface TrialLead {
  id: string;
  name: string;
  phone: string;
  preferredSlot: AccessSlot;
  planInterest?: string;
  status: LeadStatus;
  createdAt: string;
}

export interface GateEvent {
  id: string;
  memberName: string;
  memberCode: string;
  verdict: "allowed" | "flag" | "denied" | "override";
  note: string;
  method: "qr" | "manual";
  timestamp: string;
}

export interface KaldorState {
  clubName: string;
  clubAddress: string;
  clubGstin: string;
  capacity: number;
  floorOverride: FloorOverride;
  floorExpiresAt: string | null;
  floorNote: string;
  quietWindow: string;
  spaces: ClubSpace[];
  plans: MembershipPlan[];
  members: MemberProfile[];
  activeMemberId: string;
  training: TrainingSetItem[];
  payments: PaymentProof[];
  invoices: GstInvoice[];
  leads: TrialLead[];
  gateEvents: GateEvent[];
  waitlistSubscribed: boolean;
}
