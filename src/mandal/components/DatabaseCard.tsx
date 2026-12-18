import { useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import { CardHeader, PaperCard, TactileButton } from '../../kit';
import { api, failureText } from '../api';
import { useMandal } from '../store/MandalContext';
import { MysqlForm } from './MysqlForm';

interface SavedConfig {
  host: string;
  port: number;
  user: string;
  database: string;
  hasPassword: boolean;
}

/** Settings ke andar: abhi ka MySQL connection aur use badalna. */
export function DatabaseCard() {
  const { settingsToken, lockSettings, pushToast, refreshBoard } = useMandal();
  const [saved, setSaved] = useState<SavedConfig | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let alive = true;
    api<{ config: SavedConfig | null }>('GET', '/api/db-config', undefined, settingsToken)
      .then((res) => alive && setSaved(res.config))
      .catch((err: unknown) => alive && setError(failureText(err)));
    return () => {
      alive = false;
    };
  }, [settingsToken]);

  return (
    <PaperCard style={{ marginBottom: 16 }}>
      <CardHeader
        icon={<Database size={15} />}
        title="MySQL Database"
        subtitle={
          saved
            ? `${saved.user}@${saved.host}:${saved.port} / ${saved.database}`
            : error || 'Details aa rahi hain…'
        }
        actions={
          saved && (
            <TactileButton size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>
              {editing ? 'Cancel' : 'Connection badlo'}
            </TactileButton>
          )
        }
      />
      {editing && saved && (
        <MysqlForm
          initial={{
            host: saved.host,
            port: String(saved.port),
            user: saved.user,
            password: '',
            database: saved.database,
          }}
          passwordSaved={saved.hasPassword}
          settingsToken={settingsToken}
          submitLabel="Naya Connection Save Karo"
          onSaved={() => {
            pushToast('Database badal gaya', 'Board ab naye database se chal raha hai.', 'green');
            void refreshBoard(true);
            lockSettings();
          }}
        >
          <div className="mw-alert-banner mw-alert-banner--amber">
            Doosra database chunne par purana data wahan apne aap nahi jata. Pehle Reports page se
            Backup Export karo, fir naye database me Restore JSON karo.
          </div>
        </MysqlForm>
      )}
    </PaperCard>
  );
}
