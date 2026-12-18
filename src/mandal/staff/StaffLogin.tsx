import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowLeft, KeyRound } from 'lucide-react';
import { AvatarMedallion, Field, PaperCard, SearchWell, TactileButton } from '../../kit';
import { api, failureText } from '../api';
import mandalLogo from '../assets/mandal-logo.png';

const LAST_KEY = 'mandal_staff_me';

interface StaffName {
  name: string;
  hasPin: boolean;
}

function lastName(): string {
  try {
    return window.localStorage.getItem(LAST_KEY) ?? '';
  } catch {
    return '';
  }
}

export function StaffLogin({ onLogin }: { onLogin: (name: string) => void }) {
  const [names, setNames] = useState<StaffName[] | null>(null);
  const [picked, setPicked] = useState('');
  const [query, setQuery] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    const load = () =>
      api<{ names: StaffName[] }>('GET', '/api/staff/names')
        .then((res) => {
          if (!alive) return;
          const sorted = [...res.names].sort((a, b) => a.name.localeCompare(b.name));
          setNames(sorted);
          setError('');
          const last = lastName();
          if (sorted.some((n) => n.hasPin && n.name === last)) setPicked(last);
        })
        .catch((err: unknown) => {
          if (!alive) return;
          setError(failureText(err));
          timer = window.setTimeout(load, 3000);
        });
    void load();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { name } = await api<{ name: string }>('POST', '/api/staff/login', { name: picked, pin });
      try {
        window.localStorage.setItem(LAST_KEY, name);
      } catch {
        // Agli baar naam dobara chunna hoga, bas.
      }
      onLogin(name);
    } catch (err) {
      setError(failureText(err));
      setPin('');
      setBusy(false);
    }
  };

  const back = () => {
    setPicked('');
    setPin('');
    setError('');
  };

  const shown = (names ?? []).filter((n) => n.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="crm-lock-screen mw-setup">
      <PaperCard className={`crm-lock-card${picked ? '' : ' mw-setup-card'}`}>
        <img src={mandalLogo} alt="Mandal WorkForce" className="mw-setup-logo" />
        <h1 className="crm-lock-card__title">{picked || 'Aap kaun ho?'}</h1>
        <p className="crm-lock-card__sub">
          {picked ? 'Apna PIN daalo.' : names ? 'Apna naam chuno, phir PIN daalo.' : 'Naam aa rahe hain…'}
        </p>
        {error && (
          <div className="mw-alert-banner mw-alert-banner--red" role="alert">
            <AlertTriangle size={15} /> {error}
          </div>
        )}

        {picked ? (
          <form className="crm-form" onSubmit={(e) => void submit(e)}>
            <Field label="PIN">
              <input
                id="staff-pin"
                className="sk-input st-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                pattern="[0-9]{4,6}"
                title="4 se 6 number"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                autoFocus
                required
              />
            </Field>
            <TactileButton type="submit" variant="brass" size="lg" block disabled={busy || pin.length < 4}>
              <KeyRound size={16} /> {busy ? 'Khul raha hai…' : 'Kholo'}
            </TactileButton>
            <TactileButton type="button" variant="ghost" block onClick={back}>
              <ArrowLeft size={15} /> Doosra naam chuno
            </TactileButton>
            <p className="crm-lock-card__sub st-names__help">PIN bhool gaye? Office se naya banwao.</p>
          </form>
        ) : (
          <>
            {(names?.length ?? 0) > 8 && (
              <SearchWell value={query} onChange={setQuery} placeholder="Naam khojo..." />
            )}
            <div className="st-names">
              {shown.map((n) => (
                <button
                  key={n.name}
                  type="button"
                  className="st-name"
                  disabled={!n.hasPin}
                  onClick={() => {
                    setPicked(n.name);
                    setError('');
                  }}
                >
                  <AvatarMedallion name={n.name} size={34} />
                  <strong>{n.name}</strong>
                  {!n.hasPin && <small>PIN nahi bana</small>}
                </button>
              ))}
            </div>
            <p className="crm-lock-card__sub st-names__help">
              Naam nahi hai ya PIN nahi bana? Office se main pipeline ki Settings me banwao.
            </p>
          </>
        )}
      </PaperCard>
    </main>
  );
}
