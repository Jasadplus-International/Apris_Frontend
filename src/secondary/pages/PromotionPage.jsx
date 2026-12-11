import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Loader2, RefreshCw, ThumbsUp, Undo2, UserMinus } from 'lucide-react';
import { PageHeader, Button, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';

const VERDICT_LABELS = {
  promoted: 'Promoted', promoted_on_trial: 'Promoted on trial',
  advised_to_repeat: 'Advised to repeat', graduated: 'Graduated',
};
const SUGGEST_ICONS = { promote: ThumbsUp, repeat: Undo2, graduate: UserMinus };

/**
 * Promotion — end of session: review every student with their verdict and
 * suggested next class, adjust any decision, then apply. The new session
 * is created with Terms 1-3 and all enrollments move in one transaction.
 */
export default function PromotionPage() {
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState('');
  const [toName, setToName] = useState('');
  const [decisions, setDecisions] = useState({});
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    authFetch(`${API}/api/secondary/sessions`)
      .then((r) => (r.ok ? r.json() : [])).then(setSessions)
      .finally(() => setLoading(false));
  }, []);

  const load = useCallback(async (sid) => {
    if (!sid) { setPreview(null); return; }
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/promotion/preview?session_id=${sid}`);
      if (r.ok) {
        const d = await r.json();
        setPreview(d);
        // default the target session name to the natural next one
        const yr = parseInt(d.from_session.session_name.slice(0, 4), 10);
        setToName(`${yr + 1}/${yr + 2}`);
        // pre-seed decisions with each student's suggestion
        const seed = {};
        for (const s of d.students) seed[s.student_id] = s.suggestion;
        setDecisions(seed);
      }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(sessionId); }, [sessionId, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const c = { promote: 0, repeat: 0, graduate: 0 };
    for (const s of preview?.students || []) c[decisions[s.student_id] || s.suggestion] = (c[decisions[s.student_id] || s.suggestion] || 0) + 1;
    return c;
  }, [preview, decisions]);

  const apply = async () => {
    if (busy || !preview) return;
    if (!window.confirm(`Apply promotion for ${preview.students.length} students into ${toName}? This opens their new enrollments now.`)) return;
    setBusy(true); setBanner(null);
    try {
      const payload = {
        from_session_id: sessionId, to_session_name: toName.trim(),
        decisions: (preview.students || []).map((s) => ({
          student_id: s.student_id,
          action: decisions[s.student_id] || s.suggestion,
        })),
      };
      const r = await authFetch(`${API}/api/secondary/promotion/apply`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Applying failed.' });
      else setBanner({
        kind: 'ok',
        text: `${d.promoted} promoted, ${d.repeated} repeating, ${d.graduated} graduated into ${d.to_session}. Activate that session when school resumes.`,
      });
      setPreview(null);
      load(''); // refresh sessions list
    } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Administration · End of session"
        title="Promotion"
        subtitle="Review each student's verdict, adjust any decision, and move the whole school into the next session in one transaction."
      />

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.text}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-2.5 mb-5 max-w-2xl">
        <select className="field" value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
          <option value="">Ending session…</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>{s.session_name}{s.is_active ? ' · active' : ''}</option>
          ))}
        </select>
        <input className="field" placeholder="New session name (e.g. 2026/2027)" value={toName}
          onChange={(e) => setToName(e.target.value)} />
      </div>

      {loading ? <Spinner label="Loading the school roll…" /> : !preview ? (
        <EmptyState icon={GraduationCap} title="Choose the ending session"
          hint="Every student enrolled in that session appears with their verdict and suggested placement." />
      ) : (
        <>
          {/* decision summary strip */}
          <div className="grid grid-cols-3 gap-4 mb-5">
            {[['Promoting', counts.promote, '#17603c'], ['Repeating', counts.repeat, '#8a6a10'],
              ['Graduating', counts.graduate, RED]].map(([label, num, color]) => (
              <div key={label} className="doc-sheet rounded-xl border border-line p-4 text-center">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-mute">{label}</div>
                <div className="font-display text-[26px] font-bold mt-1" style={{ color }}>{num}</div>
              </div>
            ))}
          </div>

          <div className="doc-sheet rounded-xl border border-line overflow-hidden overflow-x-auto mb-5">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[10.5px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-[#fafbfd]">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 whitespace-nowrap">Current class</th>
                  <th className="px-4 py-3 text-right">Average</th>
                  <th className="px-4 py-3 whitespace-nowrap">Engine verdict</th>
                  <th className="px-4 py-3">Decision</th>
                </tr>
              </thead>
              <tbody>
                {preview.students.map((s, i) => {
                  const Icon = SUGGEST_ICONS[s.suggestion] || RefreshCw;
                  const action = decisions[s.student_id] || s.suggestion;
                  return (
                    <motion.tr key={s.student_id}
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: Math.min(i * 0.02, 0.4) }}
                      className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-ink whitespace-nowrap">{s.name}</div>
                        <div className="font-mono text-[11px] text-mute">{s.admission_number}</div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{s.class}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {s.average != null ? `${s.average}%` : '-'}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {s.verdict ? (
                          <span className="text-[11px]">{VERDICT_LABELS[s.verdict] || s.verdict}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-mute">
                            <Icon size={12} /> suggest {s.suggestion}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <select className="field text-[12px] py-1.5 w-[120px]"
                          value={action} onChange={(e) => setDecisions({ ...decisions, [s.student_id]: e.target.value })}>
                          <option value="promote">Promote</option>
                          <option value="repeat">Repeat</option>
                          <option value="graduate">Graduate</option>
                        </select>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-3">
            <Button icon={GraduationCap} onClick={apply} disabled={busy || !toName.trim()}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              Apply promotion into {toName || 'the new session'}
            </Button>
            <p className="text-[11.5px] text-mute">
              Promotions open enrollments in {toName || 'the new session'} immediately - activate it when school resumes.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
