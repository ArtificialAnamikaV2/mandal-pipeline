import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { CardHeader, PaperCard, StatusTag, TactileButton } from '../../kit';
import { useMandal } from '../store/MandalContext';

/** Settings ke andar: har staff ka staff dashboard PIN banana, badalna, hatana. */
export function StaffPinCard() {
  const { allStaffNames, setStaffPin, state } = useMandal();
  const [editing, setEditing] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const withPin = new Set(state.settings.pinStaff.map((n) => n.toLowerCase()));

  const save = async (name: string, next: string | null) => {
    if (busy) return;
    setBusy(true);
    const res = await setStaffPin(name, next);
    setBusy(false);
    if (res.ok) {
      setEditing('');
      setPin('');
    }
  };

  return (
    <PaperCard style={{ marginBottom: 16 }}>
      <CardHeader
        icon={<KeyRound size={15} />}
        title="Staff Dashboard PIN"
        subtitle="Bina PIN ke staff dashboard nahi khulta. PIN badalne par us staff ko dobara login karna padega"
      />
      <ul className="mw-pin-list">
        {allStaffNames.map((name) => {
          const hasPin = withPin.has(name.toLowerCase());
          return (
            <li key={name}>
              <strong>{name}</strong>
              <StatusTag tone={hasPin ? 'green' : 'slate'}>{hasPin ? 'PIN hai' : 'PIN nahi bana'}</StatusTag>
              {editing === name ? (
                <form
                  className="mw-pin-list__form"
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void save(name, pin);
                  }}
                >
                  <input
                    className="sk-input"
                    aria-label={`${name} ka naya PIN`}
                    placeholder="4-6 number"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    autoFocus
                  />
                  <TactileButton type="submit" size="sm" variant="solid" disabled={busy || pin.length < 4}>
                    Save
                  </TactileButton>
                  <TactileButton type="button" size="sm" variant="ghost" onClick={() => setEditing('')}>
                    Cancel
                  </TactileButton>
                </form>
              ) : (
                <span className="mw-pin-list__form">
                  <TactileButton
                    size="sm"
                    variant="ghost"
                    aria-label={`${name} ka PIN ${hasPin ? 'badlo' : 'banao'}`}
                    onClick={() => {
                      setEditing(name);
                      setPin('');
                    }}
                  >
                    {hasPin ? 'PIN badlo' : 'PIN banao'}
                  </TactileButton>
                  {hasPin && (
                    <TactileButton
                      size="sm"
                      variant="ghost"
                      aria-label={`${name} ka PIN hatao`}
                      disabled={busy}
                      onClick={() => void save(name, null)}
                    >
                      Hatao
                    </TactileButton>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </PaperCard>
  );
}
