import { useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  CalendarPlus,
  CheckSquare,
  FileSpreadsheet,
  Plus,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  Chip,
  Field,
  IconButton,
  Modal,
  TactileButton,
  addDaysIso,
  todayIso,
  useSkeuoTheme,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type {
  CalendarEvent,
  Company,
  Contact,
  CrmModalPayload,
  Deal,
  DealStageId,
  Quote,
  QuoteLineItem,
  Task,
} from '../types';

const LOST_REASON_PRESETS = [
  'Budget freeze / deferred quarter',
  'Incumbent vendor renewal',
  'Missing ERP connector',
  'Timeline slipped past fiscal close',
  'No decision / project paused',
];

function DealForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { deals, stages, companies, contacts, team, user, saveDeal } = useCrm();
  const existing: Deal | undefined =
    payload?.deal ??
    (payload?.dealId ? deals.find((d) => d.id === payload.dealId) : undefined);

  const [name, setName] = useState(existing?.name ?? '');
  const [company, setCompany] = useState(
    existing?.company ??
      (typeof payload?.company === 'string'
        ? payload.company
        : payload?.company?.name ?? companies[0]?.name ?? ''),
  );
  const [contact, setContact] = useState<string>(
    existing?.contact ?? payload?.contactId ?? '',
  );
  const [value, setValue] = useState<string>(
    existing ? String(existing.value) : '45000',
  );
  const [stage, setStage] = useState<DealStageId>(
    existing?.stage ?? payload?.stage ?? 'qualified',
  );
  const [priority, setPriority] = useState<Deal['priority']>(
    existing?.priority ?? 'Medium',
  );
  const [close, setClose] = useState(
    existing?.close ?? addDaysIso(todayIso(), 14),
  );
  const [owner, setOwner] = useState(existing?.owner ?? user.name);
  const [source, setSource] = useState(existing?.source ?? 'Inbound');
  const [next, setNext] = useState(existing?.next ?? '');
  const [lostReason, setLostReason] = useState(existing?.lostReason ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a deal title.');
      return;
    }
    if (!company.trim()) {
      setError('Please specify a company.');
      return;
    }
    saveDeal({
      id: existing?.id,
      created: existing?.created,
      name: name.trim(),
      company: company.trim(),
      contact: contact || null,
      value: Math.max(0, Number(value) || 0),
      stage,
      owner,
      close,
      source,
      priority,
      next: next.trim() || 'Schedule follow-up call',
      ...(stage === 'lost' ? { lostReason: lostReason.trim() || 'Other' } : {}),
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit Deal' : 'New Deal'}
      subtitle={
        existing
          ? `Updating ${existing.name}`
          : 'Pin a new opportunity to your pipeline corkboard'
      }
      icon={<Briefcase size={17} />}
      width={560}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-deal-form" variant="solid">
            {existing ? 'Save Deal' : 'Create Deal'}
          </TactileButton>
        </>
      }
    >
      <form id="crm-deal-form" className="crm-form" onSubmit={handleSubmit}>
        <div className="crm-form-grid">
          <div className="crm-form-span2">
            <Field label="Deal Name" error={error}>
              <input
                className="sk-input"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Alder & Finch Regional Rollout"
                autoFocus
              />
            </Field>
          </div>

          <Field label="Company">
            <input
              className="sk-input"
              list="crm-company-datalist"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Select or type company"
            />
            <datalist id="crm-company-datalist">
              {companies.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </Field>

          <Field label="Primary Contact">
            <select
              className="sk-select"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            >
              <option value="">Unassigned</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.company})
                </option>
              ))}
            </select>
          </Field>

          <Field label="Deal Value">
            <input
              className="sk-input"
              type="number"
              min={0}
              step={500}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </Field>

          <Field label="Stage">
            <select
              className="sk-select"
              value={stage}
              onChange={(e) => setStage(e.target.value as DealStageId)}
            >
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.prob}%)
                </option>
              ))}
            </select>
          </Field>

          <Field label="Target Close Date">
            <input
              className="sk-input"
              type="date"
              value={close}
              onChange={(e) => setClose(e.target.value)}
            />
          </Field>

          <Field label="Priority">
            <select
              className="sk-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Deal['priority'])}
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </Field>

          <Field label="Owner">
            <select
              className="sk-select"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              {team.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Lead Source">
            <select
              className="sk-select"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="Inbound">Inbound</option>
              <option value="Outbound">Outbound</option>
              <option value="Referral">Referral</option>
              <option value="Partner">Partner</option>
              <option value="Expansion">Expansion</option>
              <option value="Conference">Conference</option>
            </select>
          </Field>

          <div className="crm-form-span2">
            <Field label="Next Step">
              <input
                className="sk-input"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                placeholder="e.g. Walk procurement through security packet"
              />
            </Field>
          </div>

          {stage === 'lost' && (
            <div className="crm-form-span2">
              <Field label="Lost Reason">
                <input
                  className="sk-input"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="Why did this deal close lost?"
                />
              </Field>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

function ContactForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { contacts, companies, team, user, saveContact } = useCrm();
  const existing: Contact | undefined =
    payload?.contact ??
    (payload?.contactId
      ? contacts.find((c) => c.id === payload.contactId)
      : undefined);

  const [name, setName] = useState(existing?.name ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [company, setCompany] = useState(
    existing?.company ??
      (typeof payload?.company === 'string'
        ? payload.company
        : payload?.company?.name ?? companies[0]?.name ?? ''),
  );
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [status, setStatus] = useState<Contact['status']>(
    existing?.status ?? 'Prospect',
  );
  const [score, setScore] = useState(String(existing?.score ?? 75));
  const [owner, setOwner] = useState(existing?.owner ?? user.name);
  const [city, setCity] = useState(existing?.city ?? '');
  const [tagsRaw, setTagsRaw] = useState((existing?.tags ?? []).join(', '));
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Contact name is required.');
      return;
    }
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    saveContact({
      id: existing?.id,
      name: name.trim(),
      title: title.trim() || 'Decision Maker',
      company: company.trim() || 'Independent',
      email: email.trim() || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@example.com`,
      phone: phone.trim() || '+1 (555) 010-0000',
      status,
      score: Math.max(0, Math.min(100, Number(score) || 50)),
      owner,
      lastTouch: existing?.lastTouch ?? todayIso(),
      tags,
      starred: existing?.starred ?? false,
      city: city.trim() || 'New York, NY',
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit Contact' : 'New Contact'}
      subtitle={
        existing
          ? `Address book card for ${existing.name}`
          : 'Add a person to your Folio address book'
      }
      icon={<UserPlus size={17} />}
      width={540}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-contact-form" variant="solid">
            {existing ? 'Save Contact' : 'Add Contact'}
          </TactileButton>
        </>
      }
    >
      <form id="crm-contact-form" className="crm-form" onSubmit={handleSubmit}>
        <div className="crm-form-grid">
          <Field label="Full Name" error={error}>
            <input
              className="sk-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Elena Rostova"
              autoFocus
            />
          </Field>

          <Field label="Title">
            <input
              className="sk-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VP of Operations"
            />
          </Field>

          <Field label="Company">
            <input
              className="sk-input"
              list="crm-contact-company-list"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
            <datalist id="crm-contact-company-list">
              {companies.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </Field>

          <Field label="Status">
            <select
              className="sk-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as Contact['status'])}
            >
              <option value="Lead">Lead</option>
              <option value="Prospect">Prospect</option>
              <option value="Customer">Customer</option>
              <option value="Churned">Churned</option>
            </select>
          </Field>

          <Field label="Email">
            <input
              className="sk-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </Field>

          <Field label="Phone">
            <input
              className="sk-input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (415) 555-0190"
            />
          </Field>

          <Field label="Lead Score (0–100)">
            <input
              className="sk-input"
              type="number"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
          </Field>

          <Field label="Owner">
            <select
              className="sk-select"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              {team.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="City">
            <input
              className="sk-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Chicago, IL"
            />
          </Field>

          <Field label="Tags (comma separated)">
            <input
              className="sk-input"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Champion, Q4 Expansion"
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}

function CompanyForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { companies, team, user, saveCompany } = useCrm();
  const companyKey =
    typeof payload?.company === 'string' ? payload.company : null;
  const existing: Company | undefined =
    payload?.company && typeof payload.company === 'object'
      ? payload.company
      : companyKey !== null
        ? companies.find(
            (c) =>
              c.id === companyKey ||
              c.name.toLowerCase() === companyKey.toLowerCase(),
          )
        : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [industry, setIndustry] = useState(existing?.industry ?? 'Software');
  const [tier, setTier] = useState<Company['tier']>(existing?.tier ?? 'Growth');
  const [size, setSize] = useState(existing?.size ?? '100-250');
  const [city, setCity] = useState(existing?.city ?? '');
  const [website, setWebsite] = useState(existing?.website ?? '');
  const [revenue, setRevenue] = useState(String(existing?.revenue ?? 25000000));
  const [health, setHealth] = useState(String(existing?.health ?? 80));
  const [owner, setOwner] = useState(existing?.owner ?? user.name);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Company name is required.');
      return;
    }
    saveCompany({
      id: existing?.id,
      since: existing?.since ?? todayIso(),
      name: name.trim(),
      industry: industry.trim() || 'Technology',
      tier,
      size: size.trim() || '50-100',
      city: city.trim() || 'San Francisco, CA',
      website: website.trim() || 'company.com',
      revenue: Math.max(0, Number(revenue) || 0),
      health: Math.max(0, Math.min(100, Number(health) || 75)),
      owner,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit Company' : 'New Company'}
      subtitle="Create or update a manila account dossier"
      icon={<Building2 size={17} />}
      width={540}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-company-form" variant="solid">
            {existing ? 'Save Company' : 'Create Company'}
          </TactileButton>
        </>
      }
    >
      <form id="crm-company-form" className="crm-form" onSubmit={handleSubmit}>
        <div className="crm-form-grid">
          <Field label="Company Name" error={error}>
            <input
              className="sk-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Meridian Retail Group"
              autoFocus
            />
          </Field>

          <Field label="Industry">
            <input
              className="sk-input"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            />
          </Field>

          <Field label="Tier">
            <select
              className="sk-select"
              value={tier}
              onChange={(e) => setTier(e.target.value as Company['tier'])}
            >
              <option value="Enterprise">Enterprise</option>
              <option value="Growth">Growth</option>
              <option value="Starter">Starter</option>
            </select>
          </Field>

          <Field label="Employee Size">
            <input
              className="sk-input"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder="250-500"
            />
          </Field>

          <Field label="Annual Revenue">
            <input
              className="sk-input"
              type="number"
              min={0}
              step={100000}
              value={revenue}
              onChange={(e) => setRevenue(e.target.value)}
            />
          </Field>

          <Field label="Health Score (0–100)">
            <input
              className="sk-input"
              type="number"
              min={0}
              max={100}
              value={health}
              onChange={(e) => setHealth(e.target.value)}
            />
          </Field>

          <Field label="City">
            <input
              className="sk-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </Field>

          <Field label="Website">
            <input
              className="sk-input"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </Field>

          <div className="crm-form-span2">
            <Field label="Account Owner">
              <select
                className="sk-select"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              >
                {team.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function TaskForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { deals, contacts, team, user, saveTask } = useCrm();
  const existing: Task | undefined = payload?.task;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [type, setType] = useState<Task['type']>(existing?.type ?? 'call');
  const [due, setDue] = useState(existing?.due ?? payload?.date ?? todayIso());
  const [time, setTime] = useState(existing?.time ?? '10:30');
  const [priority, setPriority] = useState<Task['priority']>(
    existing?.priority ?? 'Medium',
  );
  const [deal, setDeal] = useState<string>(
    existing?.deal ?? payload?.dealId ?? '',
  );
  const [contact, setContact] = useState<string>(
    existing?.contact ?? payload?.contactId ?? '',
  );
  const [owner, setOwner] = useState(existing?.owner ?? user.name);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please describe the task.');
      return;
    }
    saveTask({
      id: existing?.id,
      done: existing?.done ?? false,
      title: title.trim(),
      type,
      due,
      time,
      priority,
      deal: deal || null,
      contact: contact || null,
      owner,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit Task' : 'New Legal-Pad Task'}
      subtitle="Add an action item to your yellow pad"
      icon={<CheckSquare size={17} />}
      width={520}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-task-form" variant="solid">
            {existing ? 'Save Task' : 'Add Task'}
          </TactileButton>
        </>
      }
    >
      <form id="crm-task-form" className="crm-form" onSubmit={handleSubmit}>
        <div className="crm-form-grid">
          <div className="crm-form-span2">
            <Field label="Task Title" error={error}>
              <input
                className="sk-input"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Call Nora Alvarez to confirm MSA signature"
                autoFocus
              />
            </Field>
          </div>

          <Field label="Type">
            <select
              className="sk-select"
              value={type}
              onChange={(e) => setType(e.target.value as Task['type'])}
            >
              <option value="call">Call</option>
              <option value="email">Email</option>
              <option value="meeting">Meeting</option>
              <option value="todo">To-do</option>
            </select>
          </Field>

          <Field label="Priority">
            <select
              className="sk-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Task['priority'])}
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </Field>

          <Field label="Due Date">
            <input
              className="sk-input"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>

          <Field label="Time">
            <input
              className="sk-input"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </Field>

          <Field label="Linked Deal">
            <select
              className="sk-select"
              value={deal}
              onChange={(e) => setDeal(e.target.value)}
            >
              <option value="">None</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Linked Contact">
            <select
              className="sk-select"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            >
              <option value="">None</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>

          <div className="crm-form-span2">
            <Field label="Owner">
              <select
                className="sk-select"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              >
                {team.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function EventForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { deals, saveEvent } = useCrm();
  const existing: CalendarEvent | undefined = payload?.event;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState(existing?.date ?? payload?.date ?? todayIso());
  const [start, setStart] = useState(existing?.start ?? payload?.start ?? '10:00');
  const [end, setEnd] = useState(existing?.end ?? payload?.end ?? '11:00');
  const [type, setType] = useState<CalendarEvent['type']>(
    existing?.type ?? 'meeting',
  );
  const [withWho, setWithWho] = useState(existing?.with ?? '');
  const [where, setWhere] = useState(existing?.where ?? 'Zoom');
  const [deal, setDeal] = useState(existing?.deal ?? payload?.dealId ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Event title is required.');
      return;
    }
    saveEvent({
      id: existing?.id,
      title: title.trim(),
      date,
      start,
      end,
      type,
      with: withWho.trim() || 'Client Team',
      where: where.trim() || 'Video Call',
      deal: deal || null,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? 'Edit Appointment' : 'Schedule Appointment'}
      subtitle="Mark an appointment on your leather desk blotter"
      icon={<CalendarPlus size={17} />}
      width={520}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-event-form" variant="solid">
            {existing ? 'Save Event' : 'Schedule Event'}
          </TactileButton>
        </>
      }
    >
      <form id="crm-event-form" className="crm-form" onSubmit={handleSubmit}>
        <div className="crm-form-grid">
          <div className="crm-form-span2">
            <Field label="Title" error={error}>
              <input
                className="sk-input"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Executive Pricing Review"
                autoFocus
              />
            </Field>
          </div>

          <Field label="Date">
            <input
              className="sk-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>

          <Field label="Type">
            <select
              className="sk-select"
              value={type}
              onChange={(e) => setType(e.target.value as CalendarEvent['type'])}
            >
              <option value="meeting">Meeting</option>
              <option value="call">Call</option>
              <option value="demo">Demo</option>
              <option value="internal">Internal</option>
            </select>
          </Field>

          <Field label="Start Time">
            <input
              className="sk-input"
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </Field>

          <Field label="End Time">
            <input
              className="sk-input"
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Field>

          <Field label="Attendees / With">
            <input
              className="sk-input"
              value={withWho}
              onChange={(e) => setWithWho(e.target.value)}
              placeholder="Nora Alvarez"
            />
          </Field>

          <Field label="Location / Link">
            <input
              className="sk-input"
              value={where}
              onChange={(e) => setWhere(e.target.value)}
              placeholder="Boardroom B · Zoom"
            />
          </Field>

          <div className="crm-form-span2">
            <Field label="Linked Deal">
              <select
                className="sk-select"
                value={deal}
                onChange={(e) => setDeal(e.target.value)}
              >
                <option value="">None</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function QuoteForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { deals, contacts, saveQuote } = useCrm();
  const { formatMoney } = useSkeuoTheme();
  const existing: Quote | undefined = payload?.quote;

  const initialDealId = existing?.deal ?? payload?.dealId ?? deals[0]?.id ?? '';
  const initialDeal = deals.find((d) => d.id === initialDealId);

  const [deal, setDeal] = useState(initialDealId);
  const [company, setCompany] = useState(
    existing?.company ?? initialDeal?.company ?? '',
  );
  const [contact, setContact] = useState<string>(
    existing?.contact ?? initialDeal?.contact ?? '',
  );
  const [status, setStatus] = useState<Quote['status']>(
    existing?.status ?? 'Draft',
  );
  const [issued, setIssued] = useState(existing?.issued ?? todayIso());
  const [expires, setExpires] = useState(
    existing?.expires ?? addDaysIso(todayIso(), 21),
  );
  const [discount, setDiscount] = useState(String(existing?.discount ?? 0));
  const [items, setItems] = useState<QuoteLineItem[]>(
    existing?.items.length
      ? existing.items
      : [{ desc: 'Annual Platform License', qty: 1, price: initialDeal?.value ?? 45000 }],
  );
  const [error, setError] = useState<string | null>(null);

  const subtotal = items.reduce(
    (sum, item) =>
      sum + Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.price) || 0),
    0,
  );
  const discPct = Math.max(0, Math.min(90, Number(discount) || 0));
  const discountAmt = subtotal * (discPct / 100);
  const netTotal = subtotal - discountAmt;

  const handleDealChange = (nextDealId: string) => {
    setDeal(nextDealId);
    const found = deals.find((d) => d.id === nextDealId);
    if (found) {
      setCompany(found.company);
      setContact(found.contact ?? '');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validItems = items
      .map((it) => ({
        desc: it.desc.trim() || 'Line item',
        qty: Math.max(1, Number(it.qty) || 1),
        price: Math.max(0, Number(it.price) || 0),
      }))
      .filter((it) => it.desc.length > 0);

    if (validItems.length === 0) {
      setError('Add at least one line item.');
      return;
    }

    saveQuote({
      id: existing?.id,
      number: existing?.number,
      deal,
      company: company.trim() || 'Client Account',
      contact: contact || null,
      status,
      issued,
      expires,
      discount: discPct,
      items: validItems,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={existing ? `Edit ${existing.number}` : 'New Quotation'}
      subtitle="Prepare a letterhead quotation with itemized pricing"
      icon={<FileSpreadsheet size={17} />}
      width={620}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-quote-form" variant="solid">
            {existing ? 'Save Quote' : 'Draft Quote'}
          </TactileButton>
        </>
      }
    >
      <form id="crm-quote-form" className="crm-form" onSubmit={handleSubmit}>
        <div className="crm-form-grid">
          <Field label="Linked Deal">
            <select
              className="sk-select"
              value={deal}
              onChange={(e) => handleDealChange(e.target.value)}
            >
              <option value="">Standalone Quote</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Company">
            <input
              className="sk-input"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Client company"
            />
          </Field>

          <Field label="Attention Contact">
            <select
              className="sk-select"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            >
              <option value="">Unassigned</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.company})
                </option>
              ))}
            </select>
          </Field>

          <Field label="Status">
            <select
              className="sk-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as Quote['status'])}
            >
              <option value="Draft">Draft</option>
              <option value="Sent">Sent</option>
              <option value="Accepted">Accepted</option>
              <option value="Declined">Declined</option>
            </select>
          </Field>

          <Field label="Issued Date">
            <input
              className="sk-input"
              type="date"
              value={issued}
              onChange={(e) => setIssued(e.target.value)}
            />
          </Field>

          <Field label="Valid Until">
            <input
              className="sk-input"
              type="date"
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </Field>

          <div className="crm-form-span2">
            <Field label="Line Items" asDiv error={error}>
              <div className="crm-quote-items">
                {items.map((item, idx) => (
                  <div key={idx} className="crm-quote-item-row">
                    <input
                      className="sk-input"
                      value={item.desc}
                      placeholder="Description"
                      onChange={(e) => {
                        const val = e.target.value;
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, desc: val } : row,
                          ),
                        );
                        setError(null);
                      }}
                    />
                    <input
                      className="sk-input"
                      type="number"
                      min={1}
                      aria-label="Quantity"
                      value={item.qty}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, qty: val } : row,
                          ),
                        );
                      }}
                    />
                    <input
                      className="sk-input"
                      type="number"
                      min={0}
                      step={100}
                      aria-label="Unit price"
                      value={item.price}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, price: val } : row,
                          ),
                        );
                      }}
                    />
                    <IconButton
                      size="sm"
                      flat
                      aria-label="Remove line item"
                      disabled={items.length <= 1}
                      onClick={() =>
                        setItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                ))}
                <div>
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { desc: 'Additional Seats / Services', qty: 1, price: 5000 },
                      ])
                    }
                  >
                    <Plus size={13} /> Add line item
                  </TactileButton>
                </div>
              </div>
            </Field>
          </div>

          <Field label="Discount (%)">
            <input
              className="sk-input"
              type="number"
              min={0}
              max={90}
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </Field>

          <div className="crm-quote-summary">
            <div className="crm-quote-summary__row">
              <span>Subtotal</span>
              <span className="sk-mono">{formatMoney(subtotal)}</span>
            </div>
            {discPct > 0 && (
              <div className="crm-quote-summary__row">
                <span>Discount ({discPct}%)</span>
                <span className="sk-mono">-{formatMoney(discountAmt)}</span>
              </div>
            )}
            <div className="crm-quote-summary__row crm-quote-summary__total">
              <span>Net Total</span>
              <span className="sk-mono">{formatMoney(netTotal)}</span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function LostReasonForm({
  payload,
  onClose,
}: {
  payload?: CrmModalPayload;
  onClose: () => void;
}) {
  const { deals, moveDeal } = useCrm();
  const { formatMoney } = useSkeuoTheme();
  const deal =
    payload?.deal ??
    (payload?.dealId ? deals.find((d) => d.id === payload.dealId) : undefined);

  const [reason, setReason] = useState(
    deal?.lostReason ?? LOST_REASON_PRESETS[0],
  );

  if (!deal) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    moveDeal(deal.id, 'lost', reason.trim() || 'Other');
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Mark Deal Closed Lost"
      subtitle={`${deal.name} · ${formatMoney(deal.value)}`}
      icon={<XCircle size={17} />}
      width={480}
      footer={
        <>
          <TactileButton variant="ghost" onClick={onClose}>
            Cancel
          </TactileButton>
          <TactileButton type="submit" form="crm-lost-form" variant="danger">
            Confirm Closed Lost
          </TactileButton>
        </>
      }
    >
      <form id="crm-lost-form" className="crm-form" onSubmit={handleSubmit}>
        <Field label="Quick Reason" asDiv>
          <div className="crm-reason-pills">
            {LOST_REASON_PRESETS.map((preset) => (
              <Chip
                key={preset}
                active={reason === preset}
                onClick={() => setReason(preset)}
              >
                {preset}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="Lost Reason Detail">
          <input
            className="sk-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Capture loss reason for win/loss reporting..."
            autoFocus
          />
        </Field>
      </form>
    </Modal>
  );
}

export function FormModals() {
  const { modal, closeModal } = useCrm();
  if (!modal) return null;

  const key = `${modal.type}-${modal.payload?.deal?.id ?? modal.payload?.contact?.id ?? modal.payload?.task?.id ?? modal.payload?.event?.id ?? modal.payload?.quote?.id ?? modal.payload?.dealId ?? 'new'}`;

  switch (modal.type) {
    case 'deal':
      return <DealForm key={key} payload={modal.payload} onClose={closeModal} />;
    case 'contact':
      return <ContactForm key={key} payload={modal.payload} onClose={closeModal} />;
    case 'company':
      return <CompanyForm key={key} payload={modal.payload} onClose={closeModal} />;
    case 'task':
      return <TaskForm key={key} payload={modal.payload} onClose={closeModal} />;
    case 'event':
      return <EventForm key={key} payload={modal.payload} onClose={closeModal} />;
    case 'quote':
      return <QuoteForm key={key} payload={modal.payload} onClose={closeModal} />;
    case 'lostReason':
      return <LostReasonForm key={key} payload={modal.payload} onClose={closeModal} />;
    default:
      return null;
  }
}
