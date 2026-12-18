import type { Tone } from '../kit';

export type CrmViewId =
  | 'dashboard'
  | 'pipeline'
  | 'inbox'
  | 'contacts'
  | 'companies'
  | 'tasks'
  | 'calendar'
  | 'quotes'
  | 'reports'
  | 'settings'
  | 'kit-studio';

export type CrmModalType =
  | 'deal'
  | 'contact'
  | 'company'
  | 'task'
  | 'event'
  | 'quote'
  | 'lostReason';

export interface UserProfile {
  id: string;
  name: string;
  first: string;
  role: string;
  email: string;
  phone: string;
  team: string;
  location: string;
  timezone: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  quota: number;
  won: number;
  calls: number;
  meetings: number;
}

export interface ActivityItem {
  id: string;
  who: string;
  verb: string;
  what: string;
  tone: Tone;
  icon: string;
  at: number;
  amount?: number;
}

export interface NotificationItem {
  id: string;
  icon: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  targetView?: CrmViewId;
}

export type DealStageId =
  | 'lead'
  | 'qualified'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost';

export interface PipelineStage {
  id: DealStageId;
  label: string;
  prob: number;
  tone: Tone;
}

export interface Deal {
  id: string;
  name: string;
  company: string;
  contact: string | null;
  value: number;
  stage: DealStageId;
  owner: string;
  close: string;
  created: string;
  source: string;
  priority: 'High' | 'Medium' | 'Low';
  next: string;
  lostReason?: string;
}

export interface DealNote {
  id: string;
  kind: 'note' | 'call' | 'email' | 'meeting';
  text: string;
  at: number;
  by: string;
}

export interface Contact {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  status: 'Lead' | 'Prospect' | 'Customer' | 'Churned';
  score: number;
  owner: string;
  lastTouch: string;
  tags: string[];
  starred: boolean;
  city: string;
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  size: string;
  city: string;
  website: string;
  revenue: number;
  health: number;
  tier: 'Enterprise' | 'Growth' | 'Starter';
  owner: string;
  since: string;
}

export interface Task {
  id: string;
  title: string;
  type: 'call' | 'email' | 'meeting' | 'todo';
  due: string;
  time: string;
  priority: 'High' | 'Medium' | 'Low';
  done: boolean;
  deal: string | null;
  contact: string | null;
  owner: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  type: 'meeting' | 'call' | 'demo' | 'internal';
  with: string;
  where: string;
  deal: string | null;
}

export interface EmailMessage {
  id: string;
  from: 'me' | 'them';
  text: string;
  at: number;
}

export interface EmailThread {
  id: string;
  contact: string;
  subject: string;
  unread: boolean;
  starred: boolean;
  label: 'Deal' | 'Customer' | 'Follow-up';
  deal?: string | null;
  at: number;
  typing?: boolean;
  messages: EmailMessage[];
}

export interface QuoteLineItem {
  desc: string;
  qty: number;
  price: number;
}

export interface Quote {
  id: string;
  number: string;
  deal: string;
  company: string;
  contact: string | null;
  status: 'Draft' | 'Sent' | 'Accepted' | 'Declined';
  issued: string;
  expires: string;
  discount: number;
  items: QuoteLineItem[];
}

export type DashboardWidgetId =
  | 'notes'
  | 'kpis'
  | 'revenue'
  | 'quota'
  | 'stages'
  | 'closing'
  | 'agenda'
  | 'tasks'
  | 'sources'
  | 'leaders'
  | 'activity';

export interface CrmPrefs {
  notifyDeals: boolean;
  notifyMentions: boolean;
  notifyTasks: boolean;
  dailyDigest: boolean;
  weeklyReport: boolean;
  autoAssign: boolean;
  rottingDays: number;
  fiscalStart: string;
  weekStart: 'Monday' | 'Sunday';
  hiddenWidgets: DashboardWidgetId[];
}

export interface CrmModalPayload {
  deal?: Deal;
  contact?: Contact;
  company?: Company | string;
  task?: Task;
  event?: CalendarEvent;
  quote?: Quote;
  stage?: DealStageId;
  date?: string;
  start?: string;
  end?: string;
  dealId?: string;
  contactId?: string;
}

export interface ReasonStat {
  reason: string;
  count: number;
  value: number;
}

export interface PersistedCrmState {
  version: number;
  user: UserProfile;
  team: TeamMember[];
  stages: PipelineStage[];
  deals: Deal[];
  dealNotes: Record<string, DealNote[]>;
  contacts: Contact[];
  companies: Company[];
  tasks: Task[];
  events: CalendarEvent[];
  threads: EmailThread[];
  quotes: Quote[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  prefs: CrmPrefs;
  signedOut: boolean;
}
