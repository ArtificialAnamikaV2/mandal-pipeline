import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { TactileButton } from '../../kit';
import { useMandal } from '../store/MandalContext';

const ADD_NEW_SENTINEL = '__ADD_NEW_STAFF__';

export interface StaffSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  required?: boolean;
}

export function StaffSelect({
  id,
  value,
  onChange,
  ariaLabel,
  required,
}: StaffSelectProps) {
  const { allStaffNames, addStaffName, staffMode } = useMandal();
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [busy, setBusy] = useState(false);
  // Jo naam list se hat chuka ho par card par laga ho, wo bhi dikhna chahiye.
  const options = !value || allStaffNames.includes(value) ? allStaffNames : [value, ...allStaffNames];

  const handleSaveNew = async () => {
    if (busy) return;
    setBusy(true);
    const saved = await addStaffName(draftName);
    setBusy(false);
    if (saved) {
      onChange(saved);
      setDraftName('');
      setAdding(false);
    }
  };

  if (adding) {
    return (
      <div className="mw-staff-add-row">
        <input
          id={id}
          type="text"
          className="sk-input"
          placeholder="Naya staff naam likho..."
          value={draftName}
          autoFocus
          onChange={(e) => setDraftName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSaveNew();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation(); // poora form band na ho
              setAdding(false);
              setDraftName('');
            }
          }}
        />
        <TactileButton
          variant="solid"
          size="sm"
          type="button"
          aria-label="Save staff name"
          onClick={() => void handleSaveNew()}
          disabled={busy || !draftName.trim()}
        >
          <Check size={14} /> Save
        </TactileButton>
        <TactileButton
          variant="ghost"
          size="sm"
          type="button"
          aria-label="Cancel adding staff"
          onClick={() => {
            setAdding(false);
            setDraftName('');
          }}
        >
          <X size={14} />
        </TactileButton>
      </div>
    );
  }

  return (
    <div className="mw-staff-select-wrap">
      <select
        id={id}
        className="sk-select"
        aria-label={ariaLabel}
        required={required}
        value={value}
        onChange={(e) => {
          if (e.target.value === ADD_NEW_SENTINEL) {
            setAdding(true);
            return;
          }
          onChange(e.target.value);
        }}
      >
        <option value="">— naam chuno —</option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        {!staffMode && <option value={ADD_NEW_SENTINEL}>+ Naya naam add karo</option>}
      </select>
      {!staffMode && <button
        type="button"
        className="mw-staff-inline-btn"
        title="Naya staff naam add karo"
        aria-label="Naya naam add karo"
        onClick={() => setAdding(true)}
      >
        <Plus size={14} />
      </button>}
    </div>
  );
}
