import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, Database, KeyRound } from 'lucide-react';
import { Field, PaperCard, TactileButton } from '../../kit';
import { api, failureText, type ServerStatus } from '../api';
import mandalLogo from '../assets/mandal-logo.png';
import { MysqlForm } from './MysqlForm';

const RETRY_MS = 3000;

/** Pehli baar: MySQL details, fir ek password. Uske baad seedha board khulta hai. */
export function SetupGate({
  children,
  staffMode = false,
}: {
  children: (recheck: () => void) => ReactNode;
  staffMode?: boolean;
}) {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [offline, setOffline] = useState('');
  const [editDb, setEditDb] = useState(false);
  const [appPassword, setAppPassword] = useState('');

  const check = useCallback(async () => {
    try {
      setStatus(await api<ServerStatus>('GET', '/api/status'));
      setOffline('');
    } catch (err) {
      setOffline(failureText(err));
    }
  }, []);
  const recheck = useCallback(() => void check(), [check]);

  useEffect(recheck, [recheck]);

  const open = status?.phase === 'ready' && status.hasPassword;
  const waiting = Boolean(offline) || status?.phase === 'db_error' || (staffMode && !open);
  useEffect(() => {
    if (!waiting) return undefined;
    const id = window.setInterval(recheck, RETRY_MS);
    return () => window.clearInterval(id);
  }, [waiting, recheck]);

  if (open) return <>{children(recheck)}</>;

  if (!status) {
    return (
      <Screen title="Mandal Pipeline" sub={offline || 'Khul raha hai…'} icon={<Database size={26} />} />
    );
  }

  // MySQL setup aur password sirf main pipeline se hote hain.
  if (staffMode) {
    return (
      <Screen
        title="Staff dashboard abhi taiyaar nahi"
        sub={
          status.phase === 'db_error'
            ? 'Database se connection nahi hai. Apne aap dobara try ho raha hai.'
            : 'Pehle office ke main pipeline me setup poora karo. Ye page apne aap khul jayega.'
        }
        icon={<AlertTriangle size={26} />}
      />
    );
  }

  if (status.phase === 'ready') return <FirstPassword onDone={recheck} />;

  if (status.phase === 'db_error' && !editDb) {
    return (
      <Screen
        title="Database se connection nahi"
        sub="Har 3 second me apne aap dobara try ho raha hai."
        icon={<AlertTriangle size={26} />}
      >
        <div className="crm-form">
          <div className="mw-alert-banner mw-alert-banner--red" role="alert">
            <AlertTriangle size={15} /> {offline || status.error}
          </div>
          <TactileButton variant="ghost" block onClick={() => setEditDb(true)}>
            <Database size={15} /> MySQL settings badlo
          </TactileButton>
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      wide
      title="MySQL Setup"
      sub={
        status.phase === 'setup'
          ? 'Pehli baar: database ki details daalo. Tables apne aap ban jayengi.'
          : status.error
      }
      icon={<Database size={26} />}
    >
      <MysqlForm
        appPassword={appPassword}
        submitLabel="Save Karo aur Jodo"
        onSaved={() => {
          setEditDb(false);
          setAppPassword('');
          recheck();
        }}
      >
        {status.hasPassword && (
          <Field label="Delete / Settings Password">
            <input
              id="setup-app-password"
              type="password"
              className="sk-input"
              value={appPassword}
              onChange={(e) => setAppPassword(e.target.value)}
              required
            />
          </Field>
        )}
      </MysqlForm>
    </Screen>
  );
}

function FirstPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError('Dono password match nahi ho rahe.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('POST', '/api/auth/password', { newPassword: password });
      onDone();
    } catch (err) {
      setError(failureText(err));
      // Ho sakta hai kisi aur screen se password abhi-abhi set hua ho.
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="Ek Password Banao"
      sub="Koi login nahi hai. Ye password sirf record delete karne aur Settings kholne par lagega."
      icon={<KeyRound size={26} />}
    >
      <form className="crm-form" style={{ textAlign: 'left' }} onSubmit={(e) => void submit(e)}>
        {error && (
          <div className="mw-alert-banner mw-alert-banner--red" role="alert">
            <AlertTriangle size={15} /> {error}
          </div>
        )}
        <Field label="Naya password (kam se kam 4 akshar)">
          <input
            id="first-pw"
            type="password"
            className="sk-input"
            autoComplete="new-password"
            minLength={4}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            required
          />
        </Field>
        <Field label="Naya password dobara daalo">
          <input
            id="first-pw-confirm"
            type="password"
            className="sk-input"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </Field>
        <TactileButton type="submit" variant="brass" size="lg" block disabled={busy}>
          <KeyRound size={16} /> Password Save Karo
        </TactileButton>
      </form>
    </Screen>
  );
}

function Screen({
  title,
  sub,
  icon,
  wide,
  children,
}: {
  title: string;
  sub: string;
  icon: ReactNode;
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <main className="crm-lock-screen mw-setup">
      <PaperCard className={`crm-lock-card${wide ? ' mw-setup-card' : ''}`}>
        <img src={mandalLogo} alt="Mandal WorkForce" className="mw-setup-logo" />
        <div className="crm-lock-card__coin">
          <div className="mw-lock-badge">{icon}</div>
        </div>
        <h1 className="crm-lock-card__title">{title}</h1>
        <p className="crm-lock-card__sub">{sub}</p>
        {children}
      </PaperCard>
    </main>
  );
}
