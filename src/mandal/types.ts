import type { Tone } from '../kit';

export type StageId = 'new' | 'visit' | 'interview' | 'working' | 'rejected';

export type MandalViewId = 'pipeline' | 'contacts' | 'tasks' | 'reports' | 'settings';

export interface ActiveUserProfile {
  name: string;
  title: string;
}

export interface CandidateDocs {
  aadhaar: boolean;
  photo: boolean;
  bank: boolean;
}

export interface FollowUpChecks {
  day7: boolean;
  day30: boolean;
}

export interface HandoverEntry {
  at: string;
  from: StageId | null;
  stage: StageId;
  by: string;
  to: string;
  client?: string;
  contact?: string;
  date?: string;
  reason?: string;
  note?: string;
}

export interface Candidate {
  id: string;
  name: string;
  phone: string;
  trade: string;
  recruiter: string;
  currentOwner: string;
  stage: StageId;
  clientCompany: string;
  companyContact: string;
  interviewDate: string;
  joiningDate: string;
  rate: string;
  docs: CandidateDocs;
  reason: string;
  followUp: FollowUpChecks;
  notes: string;
  history: HandoverEntry[];
  rev: number;
  createdAt: string;
  stageAt: string;
  updatedAt: string;
  archived?: boolean;
  archivedAt?: string;
  archivedBy?: string;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface ContactRegisterRow {
  id: string;
  candidateId: string;
  name: string;
  phone: string;
  trade: string;
  recruiter: string;
  addedDate: string;
  createdAt: string;
  currentStage: StageId;
  currentOwner: string;
  clientCompany: string;
  archived: boolean;
  deleted: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  addedAt: string;
}

export interface AlertItem {
  id:
    | 'stuck_2d'
    | 'interview_today'
    | 'interview_overdue'
    | 'followup_7d'
    | 'followup_30d';
  label: string;
  tone: 'red' | 'amber';
}

export interface StageMeta {
  id: StageId;
  label: string;
  sub: string;
  tone: Tone;
  stripColor: string;
  nextStageId: StageId | null;
}

export interface HandoverInput {
  targetStage: StageId;
  by: string;
  to: string;
  client?: string;
  contact?: string;
  date?: string;
  reason?: string;
  note?: string;
}

export interface AddCandidateInput {
  name: string;
  phone?: string;
  trade?: string;
  recruiter?: string;
  currentOwner?: string;
  rate?: string;
  notes?: string;
}

export interface MandalSettings {
  /** Har badlaav par badhta hai; purana live message naye data ko mita nahi sakta. */
  rev: number;
  hasPassword: boolean;
  staff: StaffMember[];
  /** Jinka staff dashboard PIN bana hua hai. */
  pinStaff: string[];
  customClients: string[];
  customTrades: string[];
  customReasons: string[];
  autoRefreshMinutes: number;
}

export interface MandalState {
  candidates: Candidate[];
  settings: MandalSettings;
  /** Sirf is browser ka: forms me pehle se kiska naam aaye. Login nahi hai. */
  activeUser: ActiveUserProfile;
}

/** Server par save karte waqt jaanch: is beech card kisi aur ne badla to nahi. */
export interface HandoverCheck {
  expectedStage: StageId;
  expectedOwner?: string;
}

export type ActionResult = { ok: true } | { ok: false; error: string; code: string };

export type CandidatePatch = Partial<
  Pick<
    Candidate,
    | 'name'
    | 'phone'
    | 'trade'
    | 'currentOwner'
    | 'clientCompany'
    | 'companyContact'
    | 'interviewDate'
    | 'joiningDate'
    | 'rate'
    | 'reason'
    | 'notes'
  >
> & { docs?: Partial<CandidateDocs>; followUp?: Partial<FollowUpChecks> };
