import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Database, PlugZap } from 'lucide-react';
import { Field, TactileButton } from '../../kit';
import { api, failureText, type DbConfigInput } from '../api';

export const DEFAULT_DB_CONFIG: DbConfigInput = {
  host: '127.0.0.1',
  port: '3306',
  user: 'root',
  password: '',
  database: 'mandal_pipeline',
};

/** MySQL connection form: pehli baar ke setup aur Settings, dono jagah yahi chalta hai. */
export function MysqlForm({
  initial = DEFAULT_DB_CONFIG,
  passwordSaved = false,
  appPassword,
  settingsToken,
  submitLabel,
  children,
  onSaved,
}: {
  initial?: DbConfigInput;
  passwordSaved?: boolean;
  appPassword?: string;
  settingsToken?: string | null;
  submitLabel: string;
  children?: ReactNode;
  onSaved: () => void;
}) {
  const [config, setConfig] = useState(initial);
  const [busy, setBusy] = useState<'test' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const bind = (key: 'host' | 'port' | 'user' | 'password' | 'database') => ({
    id: `db-${key}`,
    className: 'sk-input',
    value: config[key],
    autoComplete: 'off',
    spellCheck: false,
    onChange: (e: { target: { value: string } }) => {
      setConfig((prev) => ({ ...prev, [key]: e.target.value }));
      setSuccess('');
    },
  });

  const send = async (action: 'test' | 'save') => {
    setBusy(action);
    setError('');
    setSuccess('');
    const body = {
      config: { ...config, keepPassword: passwordSaved && !config.password },
      password: appPassword,
    };
    try {
      if (action === 'test') {
        const res = await api<{ contacts: number; version: string }>(
          'POST',
          '/api/setup/test',
          body,
          settingsToken,
        );
        setSuccess(
          `Connection sahi hai (MySQL ${res.version}). Is database me ${res.contacts} contact hain.`,
        );
      } else {
        await api('POST', '/api/setup/save', body, settingsToken);
        onSaved();
      }
    } catch (err) {
      setError(failureText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <form
      className="crm-form"
      style={{ textAlign: 'left' }}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void send('save');
      }}
    >
      <div className="crm-form-grid">
        <Field label="MySQL Host">
          <input {...bind('host')} placeholder="127.0.0.1" required />
        </Field>
        <Field label="Port">
          <input {...bind('port')} inputMode="numeric" placeholder="3306" required />
        </Field>
        <Field label="Username">
          <input {...bind('user')} placeholder="root" required />
        </Field>
        <Field label="MySQL Password">
          <input
            {...bind('password')}
            type="password"
            autoComplete="new-password"
            placeholder={passwordSaved ? 'Khaali = purana hi rahega' : 'XAMPP me aksar khaali'}
          />
        </Field>
        <div className="crm-form-span2">
          <Field label="Database ka naam" hint="Na ho to apne aap ban jayega">
            <input {...bind('database')} placeholder="mandal_pipeline" required />
          </Field>
        </div>
      </div>
      {children}
      {error && (
        <div className="mw-alert-banner mw-alert-banner--red" role="alert">
          <AlertTriangle size={15} /> {error}
        </div>
      )}
      {success && (
        <div className="mw-alert-banner mw-alert-banner--green" role="status">
          <CheckCircle2 size={15} /> {success}
        </div>
      )}
      <div className="mw-setup-actions">
        <TactileButton
          type="button"
          variant="ghost"
          disabled={busy !== null}
          onClick={() => void send('test')}
        >
          <PlugZap size={15} /> {busy === 'test' ? 'Check ho raha hai…' : 'Connection Test Karo'}
        </TactileButton>
        <TactileButton type="submit" variant="brass" disabled={busy !== null}>
          <Database size={15} /> {busy === 'save' ? 'Jud raha hai…' : submitLabel}
        </TactileButton>
      </div>
    </form>
  );
}
