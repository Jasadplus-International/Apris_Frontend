import { useCallback, useEffect, useState } from 'react';
import { Alert, Select } from '@mantine/core';
import {
  IconStar as Star,
  IconInfoCircle as Info,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './ConventionsPage.module.css';

/**
 * Affective & Psychomotor ratings — the form teacher's 1–5 grid per student
 * per term (attendance and remarks live on the published card under Report
 * Cards → Remarks).
 */
export default function ConventionsPage({ myRole }) {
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
        const all = sessions.flatMap((s) => (s.terms || []).map((t) => ({
          ...t, session: s.session_name, session_active: s.is_active,
        }))).sort((a, b) => b.session.localeCompare(a.session) || a.term_number - b.term_number);
        setTerms(all);
        const current = all.find((t) => t.is_current)
          || all.find((t) => t.session_active)
          || all[0];
        if (current) setTermId(current.id);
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

  useEffect(() => { load(); }, [load]);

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

  const classData = (myRole === 'Teacher' ? classes.filter((c) => c.is_form_teacher) : classes)
    .map((c) => ({ value: String(c.id), label: c.display_name }));
  const termData = terms.map((t) => ({
    value: String(t.id),
    label: `${t.session} · Term ${t.term_number}${t.is_current ? ' · current' : ''}`,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Results · Conventions"
        title="Affective & Psychomotor"
        subtitle="The 1–5 ratings that print under each term's report card — punctuality, neatness, handwriting and the rest. Form teachers rate their own class."
      />

      <div className={styles.selectors}>
        <Select
          aria-label="Class arm"
          placeholder="Class arm…"
          data={classData}
          value={classId ? String(classId) : null}
          onChange={(value) => setClassId(value ?? '')}
        />
        <Select
          aria-label="Term"
          placeholder="Term…"
          data={termData}
          value={termId ? String(termId) : null}
          onChange={(value) => setTermId(value ?? '')}
        />
      </div>

      {banner && (
        <Alert color={banner.kind === 'ok' ? 'green' : 'red'} variant="light" radius="md" mb="md">
          {banner.text}
        </Alert>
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
          <div className={styles.note}>
            <Info size={14} className={styles.noteIcon} />
            <span className={styles.noteText}>Rating scale: 1 = rarely … 5 = consistently. Saved ratings apply to every report card for this term.</span>
          </div>
          <div className={`doc-sheet ${styles.sheet}`}>
            <div className={styles.scroll}>
              <table className={`ledger ${styles.grid}`}>
                <thead>
                  <tr>
                    <th>Student</th>
                    {grid.domains.map((d) => (
                      <th key={d.id} className={styles.center}>
                        <span className={styles.domainName}>{d.name}</span>
                        <span className={styles.domainType}>{d.type}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grid.students.map((st) => (
                    <tr key={st.student_id}>
                      <td>
                        <span className={styles.studentName}>{st.name}</span>
                        <span className={styles.admission}>{st.admission_number}</span>
                      </td>
                      {grid.domains.map((d) => {
                        const key = `${st.student_id}:${d.id}`;
                        return (
                          <td key={d.id} className={styles.center}>
                            <select
                              className={styles.ratingSelect}
                              value={draft[key] ?? ''}
                              aria-label={`${st.name} — ${d.name}`}
                              onChange={(e) => setVal(key, e.target.value)}>
                              <option value="">—</option>
                              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className={styles.saveRow}>
            <Button onClick={save} disabled={busy} icon={Star} loading={busy}>
              Save ratings
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
