import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Loader2, Info } from 'lucide-react';
import { PageHeader, Button, EmptyState, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

/**
 * Affective & Psychomotor ratings — the form teacher's 1–5 grid per student
 * per term (attendance and remarks live on the published card under Report
 * Cards → Remarks).
 */
export default function ConventionsPage() {
  const [terms, setTerms] = useState([]);
  const [termId, setTermId] = useState('');
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [grid, setGrid] = useState(null);
  const [draft, setDraft] = useState({}); // "studentId:domainId" -> 1..5
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    (async () => {
      const [cr, sr] = await Promise.all([
        authFetch(`${API}/api/secondary/classes`),
        authFetch(`${API}/api/secondary/sessions`),
      ]);
      if (cr.ok) setClasses(await cr.json());
      if (sr.ok) {
        const sessions = await sr.json();
        const active = sessions.find((x) => x.is_active) || sessions[0];
        if (active) {
          setTerms(active.terms.map((t) => ({ ...t, session: active.session_name })));
          setTermId((active.terms.find((t) => t.is_current) || active.terms[0] || {}).id || '');
        }
      }
    })();
  }, []);

  const load = useCallback(async () => {
    if (!termId || !classId) { setGrid(null); return; }
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/affective?term_id=${termId}&class_id=${classId}`);
      if (r.ok) {
        const d = await r.json();
        setGrid(d);
        const next = {};
        for (const [sid, byDomain] of Object.entries(d.ratings || {})) {
          for (const [did, val] of Object.entries(byDomain || {})) next[`${sid}:${did}`] = val;
        }
        setDraft(next);
      } else setGrid(null);
    } finally { setLoading(false); }
  }, [termId, classId]);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!grid || busy) return;
    setBusy(true); setBanner(null);
    try {
      const marks = grid.students.map((st) => ({
        [st.student_id]: Object.fromEntries(grid.domains.map((d) => [d.id, draft[`${st.student_id}:${d.id}`] ?? null])),
      }));
      const r = await authFetch(`${API}/api/secondary/affective`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term_id: termId, class_id: classId, marks }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Saving failed.' });
      else setBanner({ kind: 'ok', text: `Ratings saved (${d.saved} entries). They print on the report card.` });
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const setVal = (key, val) => setDraft((p) => ({ ...p, [key]: Number(val) }));

  return (
    <div>
      <PageHeader
        eyebrow="Results · Conventions"
        title="Affective & Psychomotor"
        subtitle="The 1–5 ratings that print under each term's report card — punctuality, neatness, handwriting and the rest. Form teachers rate their own class."
      />

      <div className="grid sm:grid-cols-2 gap-2.5 mb-5 max-w-2xl">
        <select className="field" value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">Class arm…</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
        </select>
        <select className="field" value={termId} onChange={(e) => setTermId(e.target.value)}>
          {terms.map((t) => (
            <option key={t.id} value={t.id}>{t.session} · Term {t.term_number}{t.is_current ? ' · current' : ''}</option>
          ))}
        </select>
      </div>

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.text}
        </div>
      )}

      {!classId || !termId ? (
        <EmptyState icon={Star} title="Choose a class arm and term"
          hint="The ratings grid opens with two selects." />
      ) : loading ? <Spinner label="Loading ratings…" />
      : !grid || grid.students.length === 0 ? (
        <EmptyState icon={Star} title="No students in this class arm"
          hint="Enrol students first — the grid follows the registry." />
      ) : (
        <>
          <div className="mb-3 rounded-xl border px-4 py-3 text-[12.5px] text-mute flex items-start gap-2"
            style={{ borderColor: '#e8d9b8', background: '#fdf9ee', color: '#6b5518' }}>
            <Info size={14} className="mt-0.5 shrink-0" />
            <span>Rating scale: 1 = rarely … 5 = consistently. Saved ratings apply to every report card for this term.</span>
          </div>
          <div className="doc-sheet rounded-xl border border-line overflow-hidden overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-[#fafbfd]">
                  <th className="px-4 py-3 whitespace-nowrap">Student</th>
                  {grid.domains.map((d) => (
                    <th key={d.id} className="px-2 py-3 text-center whitespace-nowrap">
                      {d.name}
                      <span className="block text-[9px] normal-case text-mute/70">{d.type}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.students.map((st, i) => (
                  <motion.tr key={st.student_id}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: Math.min(i * 0.03, 0.4) }}
                    className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="font-medium text-ink">{st.name}</span>
                      <span className="block font-mono text-[11px] text-mute">{st.admission_number}</span>
                    </td>
                    {grid.domains.map((d) => {
                      const key = `${st.student_id}:${d.id}`;
                      return (
                        <td key={d.id} className="px-2 py-2 text-center">
                          <select
                            className="field w-[58px] text-center font-mono text-[13px] px-1"
                            value={draft[key] ?? ''}
                            onChange={(e) => setVal(key, e.target.value)}>
                            <option value="">—</option>
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={save} disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Star size={16} />} Save ratings
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
