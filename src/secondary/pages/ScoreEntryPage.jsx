import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardEdit, Loader2, Save, Send, Lock, AlertTriangle, CircleCheck,
} from 'lucide-react';
import { PageHeader, Button, EmptyState, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const STATUS_LABELS = {
  draft: 'Draft — saved, not handed in',
  submitted: 'Submitted — waiting for the exam officer',
  under_review: 'Under review',
  returned: 'Returned — corrections needed',
  approved: 'Approved by the exam officer',
  published: 'Published',
};

/**
 * Score Entry — the CA + exam grid for one class arm / subject / term.
 * Drafts save freely; Submit hands the batch to the exam officer. Returned
 * batches open for correction with the officer's comment visible.
 */
export default function ScoreEntryPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [classes, setClasses] = useState([]);
  const [classSubjects, setClassSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [classId, setClassId] = useState('');
  const [csId, setCsId] = useState('');
  const [termId, setTermId] = useState('');
  const [grid, setGrid] = useState(null);       // server grid + local edits
  const [values, setValues] = useState({});     // {"studentId:componentId": [str]}
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  // role-filtered class arms: teachers only see their own assignments
  useEffect(() => {
    (async () => {
      const [cr, sr] = await Promise.all([
        authFetch(`${API}/api/secondary/classes`),
        authFetch(`${API}/api/secondary/sessions`),
      ]);
      if (cr.ok) setClasses(await cr.json());
      if (sr.ok) setSessions(await sr.json());
    })();
  }, []);

  const activeSession = useMemo(() => sessions.find((s) => s.is_active), [sessions]);
  const terms = activeSession?.terms || [];
  const termOptions = useMemo(() => {
    const sorted = [...terms].sort((a, b) => a.term_number - b.term_number);
    return sorted.map((t) => ({
      ...t,
      label: `Term ${t.term_number}${t.is_current ? ' · current' : ''}`,
    }));
  }, [terms]);

  useEffect(() => {
    if (!termId && termOptions.some((t) => t.is_current)) {
      setTermId(termOptions.find((t) => t.is_current).id);
    }
  }, [termOptions, termId]);

  // load class-arm subjects when a class arm is chosen
  useEffect(() => {
    if (!classId) { setClassSubjects([]); setCsId(''); return; }
    authFetch(`${API}/api/secondary/classes/${classId}/subjects`)
      .then(async (r) => {
        if (!r.ok) { setClassSubjects([]); return; }
        const all = await r.json();
        // teachers only mark their own assignments — the others don't get grids
        setClassSubjects(myRole === 'Teacher' ? all.filter((cs) => cs.teacher_id) : all);
      });
  }, [classId, myRole]);

  const loadGrid = useCallback(async (cl = classId, cs = csId, t = termId) => {
    if (!cl || !cs || !t) { setGrid(null); return; }
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/scores?class_subject_id=${cs}&term_id=${t}`);
      if (r.ok) {
        const d = await r.json();
        setGrid(d);
        const v = {};
        for (const st of d.students || []) {
          for (const c of d.components || []) {
            const raw = st.values[c.id];
            v[`${st.student_id}:${c.id}`] = raw === null || raw === undefined ? '' : String(raw);
          }
        }
        setValues(v);
      } else {
        const d = await r.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'The grid could not be loaded.' });
        setGrid(null);
      }
    } finally { setLoading(false); }
  }, [classId, csId, termId]);

  useEffect(() => { loadGrid(); }, [loadGrid]);

  const setVal = (sid, cid, max, raw) => {
    let v = raw.replace(/[^\d.]/g, '');
    const num = parseFloat(v);
    if (v !== '' && (!Number.isNaN(num)) && num > max) v = String(max);
    setValues((p) => ({ ...p, [`${sid}:${cid}`]: v }));
  };

  const dirty = useMemo(() => {
    if (!grid) return false;
    for (const st of grid.students) {
      for (const c of grid.components) {
        const orig = st.values[c.id];
        const now = values[`${st.student_id}:${c.id}`] ?? '';
        const origStr = orig === null || orig === undefined ? '' : String(orig);
        if (origStr !== now && !(origStr === String(parseFloat(now)) && now !== '')) {
          if (!(origStr === '' && now === '')) return true;
        }
      }
    }
    return false;
  }, [grid, values]);

  const save = async (submitAfter = false) => {
    if (!grid || busy) return;
    setBusy(true); setBanner(null);
    try {
      const rows = grid.students.map((st) => ({
        student_id: st.student_id,
        values: Object.fromEntries(grid.components.map((c) => {
          const v = values[`${st.student_id}:${c.id}`] ?? '';
          return [c.id, v === '' ? null : parseFloat(v)];
        })),
      }));
      const r = await authFetch(`${API}/api/secondary/scores`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_subject_id: csId, term_id: termId, rows }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Saving failed.' }); return; }
      if (submitAfter) {
        const sr = await authFetch(`${API}/api/secondary/scores/submit`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ class_subject_id: csId, term_id: termId }),
        });
        const sd = await sr.json().catch(() => null);
        if (!sr.ok) { setBanner({ kind: 'err', text: sd?.detail || 'Submitting failed.' }); loadGrid(); return; }
        setBanner({ kind: 'ok', text: 'Marks handed to the exam officer for review.' });
      } else {
        setBanner({ kind: 'ok', text: `Draft saved — ${d.changed} change${d.changed === 1 ? '' : 's'} recorded (audited).` });
      }
      loadGrid();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const editable = !grid?.submission || ['draft', 'returned'].includes(grid.submission.status);
  const chosenCs = classSubjects.find((cs) => cs.class_subject_id === csId);
  const canAct = isAdmin || myRole === 'ExamOfficer' || !!chosenCs?.teacher_id;

  return (
    <div>
      <PageHeader
        eyebrow="Results · Entry"
        title="Score Entry"
        subtitle="Key in continuous assessment and examination marks. Blanks mean 'not taken' — they are never scored as zero."
      />

      {/* selectors */}
      <div className="grid sm:grid-cols-3 gap-2.5 mb-5 max-w-3xl">
        <select className="field" value={classId} onChange={(e) => { setClassId(e.target.value); setCsId(''); }}>
          <option value="">Class arm…</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
        </select>
        <select className="field" value={csId} disabled={!classId}
          onChange={(e) => setCsId(e.target.value)}>
          <option value="">Subject…</option>
          {classSubjects.map((cs) => (
            <option key={cs.class_subject_id} value={cs.class_subject_id}>
              {cs.subject_name}{!isAdmin && !cs.teacher_name ? '' : ''}
            </option>
          ))}
        </select>
        <select className="field" value={termId} onChange={(e) => setTermId(e.target.value)}>
          {termOptions.map((t) => <option key={t.id} value={t.id}>{`Term ${t.term_number}${t.is_current ? ' · current' : ''}${t.result_published ? ' · published' : ''}`}</option>)}
        </select>
      </div>

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px] flex items-start gap-2"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.kind === 'ok' ? <CircleCheck size={14} className="mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />}
          <span className="flex-1">{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-[12px] underline shrink-0 opacity-70 hover:opacity-100">dismiss</button>
        </div>
      )}

      {!classId || !csId || !termId ? (
        <EmptyState icon={ClipboardEdit} title="Choose a class arm, subject and term"
          hint="The entry grid opens with three selects — everything else loads itself." />
      ) : loading ? <Spinner label="Loading the grid…" />
      : !grid || grid.students.length === 0 ? (
        <EmptyState icon={ClipboardEdit} title="No students to mark"
          hint="Enrol students in this class arm first — the grid follows the registry." />
      ) : (
        <div className="doc-sheet rounded-xl border border-line overflow-hidden">
          {/* status strip */}
          <div className="px-4 py-3 border-b border-line bg-[#fafbfd] flex flex-wrap items-center gap-3 text-[12.5px]">
            <span className="font-medium text-ink">{grid.subject}</span>
            <span className="text-mute">· {grid.class} · Term {grid.term_number}</span>
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-wide"
              style={grid.submission?.status === 'returned'
                ? { borderColor: '#f0d9a8', background: '#fdf6e7', color: '#6b5518' }
                : { borderColor: '#dfe4ee', background: '#fff', color: '#5b6a86' }}>
              <Lock size={11} /> {STATUS_LABELS[grid.submission?.status || 'draft']}
            </span>
          </div>
          {grid.submission?.status === 'returned' && grid.submission.comment && (
            <div className="px-4 py-3 text-[13px]" style={{ background: '#fdf6e7', color: '#6b5518', borderBottom: '1px solid #f0d9a8' }}>
              <b>Exam officer's note:</b> {grid.submission.comment}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-[#fafbfd]">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 whitespace-nowrap">Admission №</th>
                  {grid.components.map((c) => (
                    <th key={c.id} className="px-2.5 py-3 text-center whitespace-nowrap" title={`Maximum ${c.max_score}`}>
                      {c.component_name}<span className="block text-[9.5px] normal-case text-mute">max {c.max_score}</span>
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
                    <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">{st.name}</td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-mute whitespace-nowrap">{st.admission_number}</td>
                    {grid.components.map((c) => {
                      const key = `${st.student_id}:${c.id}`;
                      return (
                        <td key={c.id} className="px-2.5 py-2">
                          <input
                            inputMode="decimal"
                            disabled={!editable}
                            className="field text-center font-mono text-[13px] px-2 w-[72px] disabled:bg-[#f3f5f9] disabled:text-mute"
                            value={values[key] ?? ''}
                            placeholder="—"
                            onChange={(e) => setVal(st.student_id, c.id, c.max_score, e.target.value)}
                          />
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-line bg-[#fafbfd] flex flex-wrap items-center gap-3">
            <span className="text-[11.5px] text-mute flex-1 min-w-[200px]">
              {editable ? 'Marks save as a draft and are audited on every change.' : 'This batch is locked — it must be returned by the exam officer to change.'}
            </span>
            {editable && (isAdmin || canAct) && (
              <span className="flex items-center gap-2.5">
                <Button variant="ghost" icon={Save} onClick={() => save(false)} disabled={busy || !dirty}>Save draft</Button>
                <Button icon={Send} onClick={() => save(true)} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : null} Submit for review</Button>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
