import { useState } from 'react';
import { Upload } from 'lucide-react';
import { TactileButton } from '../../kit';
import { LEGACY_KEY, useMandal } from '../store/MandalContext';

const DONE_KEY = `${LEGACY_KEY}_uploaded`;

function readLegacy(): { raw: string; count: number } | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { candidates?: unknown[] };
    const count = Array.isArray(parsed?.candidates) ? parsed.candidates.length : 0;
    return count > 0 ? { raw, count } : null;
  } catch {
    return null;
  }
}

/** Purana version data sirf browser me rakhta tha. Ye use ek click me database me bhejta hai. */
export function LegacyUploadBanner() {
  const { importBackupJson, loaded, pushToast } = useMandal();
  const [legacy, setLegacy] = useState(readLegacy);
  const [busy, setBusy] = useState(false);

  if (!legacy || !loaded) return null;

  const upload = async () => {
    setBusy(true);
    const res = await importBackupJson(legacy.raw);
    setBusy(false);
    if (!res.ok) {
      pushToast('Upload nahi hua', res.error, 'red');
      return;
    }
    try {
      // Delete nahi karte: naam badal kar backup ki tarah isi browser me rakhte hain.
      window.localStorage.setItem(DONE_KEY, legacy.raw);
      window.localStorage.removeItem(LEGACY_KEY);
    } catch {
      // Storage full ho to purani copy jaisi hai waisi rehti hai; dobara upload se duplicate nahi banta.
    }
    setLegacy(null);
    pushToast(
      'Purana data database me aa gaya',
      `${res.result?.added ?? 0} naye jude, ${res.result?.updated ?? 0} update hue.`,
      'green',
    );
  };

  return (
    <div className="mw-alert-banner mw-alert-banner--amber mw-offline-bar" role="status">
      <Upload size={16} />
      <span style={{ flex: '1 1 260px' }}>
        <strong>Is browser me purane version ke {legacy.count} record hain.</strong> Inhe database me
        bhejo taaki sabko dikhein. Jo record pehle se hain wo duplicate nahi honge.
      </span>
      <TactileButton size="sm" variant="solid" disabled={busy} onClick={() => void upload()}>
        {busy ? 'Ja raha hai…' : 'Database me bhejo'}
      </TactileButton>
    </div>
  );
}
