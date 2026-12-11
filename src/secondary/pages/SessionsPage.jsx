import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarRange, Plus, Play, Flag, CheckCircle2 } from 'lucide-react';
import { PageHeader, Button, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

/**
 * Sessions & Terms — the academic calendar: create sessions (three terms are
 * opened automatically), activate one, and carry the current term forward.
 */
export default function SessionsPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [sessions, setSessions] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/sessions`);
      if (r.ok) setSessions(await r.json());
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const createSession = async (e) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/sessions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_name: name.trim(), is_active: true }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Could not create the session.' });
      else { setBanner({ kind: 'ok', text: 'Session created with Terms 1-3 - now open a term.' }); setName(''); }
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const termAction = async (termId, body) => {
    if (busy) return;
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/terms/${termId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'The change was refused.' });
      else setBanner({ kind: 'ok', text: 'Saved.' });
      load();
    } finally { setBusy(false); }
  };

  const activate = async (sessionId) => {
    if (busy) return;
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/sessions/${sessionId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: true }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Could not activate the session.' });
      else setBanner({ kind: 'ok', text: 'Session activated.' });
      load();
    } finally { setBusy(false); }
  };

  if (loading) return <Spinner label="Loading the calendar…" />;

  return (
    <div>
      <PageHeader
        eyebrow="Academics · Calendar"
        title="Sessions &amp; Terms"
        subtitle="One active session, one current term — every mark, report card and verdict keys off this."
        actions={isAdmin && (
          <form onSubmit={createSession} className="flex items-center gap-2">
            <input className="field w-[150px]" placeholder="e.g. 2026/2027" value={name}
              onChange={(e) => setName(e.target.value)} />
            <Button type="submit" icon={Plus} disabled={busy || name.trim().length < 3}>Create session</Button>
          </form>
        )}
      />

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.text}
        </div>
      )}

      {sessions.length === 0 ? (
        <EmptyState icon={CalendarRange} title="No sessions yet"
          hint="Create the school's first session above - Terms 1 to 3 open automatically." />
      ) : (
        <div className="space-y-4">
          {sessions.map((s, i) => (
            <motion.div key={s.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(i * 0.05, 0.4) }}
              className={`doc-sheet rounded-xl border p-5 ${s.is_active ? 'border-[#c8282c]' : 'border-line'}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-display text-[17px] font-semibold text-ink">{s.session_name}</span>
                {s.is_active && (
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wide rounded-full px-2.5 py-1"
                    style={{ background: '#edf9f1', color: '#17603c', border: '1px solid #bfe3cd' }}>
                    <Play size={10} /> Active session
                  </span>
                )}
                {!s.is_active && isAdmin && (
                  <Button variant="ghost" icon={Play} onClick={() => activate(s.id)} disabled={busy}>
                    Activate
                  </Button>
                )}
              </div>
              <div className="mt-4 grid sm:grid-cols-3 gap-3">
                {s.terms.map((t) => (
                  <div key={t.id} className={`rounded-xl border px-4 py-3 ${t.is_current ? 'border-[#c8282c] bg-[#fdf6f6]' : 'border-line'}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-ink">Term {t.term_number}</span>
                      {t.is_current && (
                        <span className="text-[9.5px] font-mono uppercase rounded-full px-2 py-0.5" style={{ background: '#c8282c', color: '#fff' }}>
                          current
                        </span>
                      )}
                      {t.result_published && (
                        <span className="text-[9.5px] font-mono uppercase rounded-full px-2 py-0.5 border border-line text-mute">
                          published
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-mute mt-1">
                      {t.start_date ? `${t.start_date} - ${t.end_date || ''}` : 'no dates set'}
                    </div>
                    {isAdmin && (
                      <div className="mt-2.5 flex items-center gap-2">
                        {!t.is_current && !t.result_published && (
                          <button onClick={() => termAction(t.id, { is_current: true })}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold hover:opacity-80" style={{ color: '#c8282c' }}>
                            <Flag size={12} /> Make current
                          </button>
                        )}
                        {t.is_current && (
                          <button onClick={() => termAction(t.id, { is_current: false })}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-mute hover:text-ink">
                            <CheckCircle2 size={12} /> End term
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
