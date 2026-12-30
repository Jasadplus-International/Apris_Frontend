import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Group, Select, Text } from '@mantine/core';
import {
  IconClipboardText as ClipboardEdit,
  IconDeviceFloppy as Save,
  IconSend as Send,
  IconLock as Lock,
  IconAlertTriangle as AlertTriangle,
  IconCircleCheck as CircleCheck,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import { confirmLeaveUnsaved, useUnsavedChanges } from '../../lib/unsaved';
import styles from './ScoreEntryPage.module.css';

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
  const [errors, setErrors] = useState({}); // "student:component" -> message
  const [submitOpen, setSubmitOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(null); // student id being updated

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

  // every session's terms, newest session first — corrections of a past term
  // must be possible without changing the school's active session
  const termOptions = useMemo(() => sessions.flatMap((s) => (s.terms || []).map((t) => ({
    ...t,
    session_name: s.session_name,
    label: `${s.session_name} · Term ${t.term_number}`
      + (t.is_current ? ' · current' : '')
      + (t.result_published ? ' · published' : ''),
  }))).sort((a, b) => b.session_name.localeCompare(a.session_name)
    || a.term_number - b.term_number), [sessions]);

  useEffect(() => {
    if (!termId) {
      const current = termOptions.find((t) => t.is_current)
        || termOptions.find((t) => t.session_name === sessions.find((s) => s.is_active)?.session_name)
        || termOptions[0];
      if (current) setTermId(current.id);
    }
  }, [termOptions, termId, sessions]);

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
        setErrors({});
      } else {
        const d = await r.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'The grid could not be loaded.' });
        setGrid(null);
      }
    } finally { setLoading(false); }
  }, [classId, csId, termId]);

  useEffect(() => { loadGrid(); }, [loadGrid]);

  // Marks are validated, never silently rewritten: a comma ("1,5") or a sign
  // ("-5") is an error the teacher must correct, not something to strip into a
  // different number. The raw text stays in the cell so it is visible.
  const validateMark = (raw, max) => {
    const text = String(raw ?? '').trim();
    if (text === '') return { value: '', error: '' };
    if (!/^\d*\.?\d*$/.test(text) || text === '.') {
      return { value: text, error: 'Numbers only — no commas, signs or units' };
    }
    if (/^\d*\.\d{2,}$/.test(text)) {
      return { value: text, error: 'One decimal place only' };
    }
    const num = parseFloat(text);
    if (Number.isNaN(num)) return { value: text, error: 'Enter a number' };
    if (num < 0 || num > max) return { value: text, error: `Maximum is ${max}` };
    return { value: text, error: '' };
  };

  const setVal = (sid, cid, max, raw) => {
    const key = `${sid}:${cid}`;
    const checked = validateMark(raw, max);
    setValues((p) => ({ ...p, [key]: checked.value }));
    setErrors((p) => ({ ...p, [key]: checked.error }));
  };

  const handlePaste = (e, rowIdx, colIdx) => {
    const text = e.clipboardData?.getData('text');
    if (!text || (!text.includes('\t') && !text.includes('\n'))) return; // single value: normal input
    if (!grid) return;
    e.preventDefault();
    // Keep the row structure exactly as copied: an absent student's blank cell
    // must stay a blank row, otherwise every later mark shifts onto the wrong
    // student. Only the empty line(s) created by the trailing newline go.
    const lines = text.replace(/\r/g, '').split('\n');
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    if (!lines.length) return;
    const nextValues = { ...values };
    const nextErrors = { ...errors };
    let filled = 0;
    lines.forEach((line, r) => {
      line.split('\t').forEach((raw, c) => {
        const st = grid.students[rowIdx + r];
        const comp = grid.components[colIdx + c];
        if (!st || !comp) return;
        const key = `${st.student_id}:${comp.id}`;
        const checked = validateMark(raw.trim(), comp.max_score);
        nextValues[key] = checked.value;
        nextErrors[key] = checked.error;
        if (checked.value !== '') filled += 1;
      });
    });
    setValues(nextValues);
    setErrors(nextErrors);
    const bad = Object.values(nextErrors).filter(Boolean).length;
    setBanner(bad
      ? { kind: 'err', text: `Pasted ${filled} marks — ${bad} need attention before saving.` }
      : { kind: 'ok', text: `Pasted ${filled} marks from the clipboard.` });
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

  // A term, class arm or subject change replaces the grid — warn before the
  // typed marks are thrown away. The shell uses the same guard for page moves.
  useUnsavedChanges(dirty);

  const changeSelector = (apply) => {
    if (confirmLeaveUnsaved()) apply();
  };

  const save = async (submitAfter = false) => {
    if (!grid || busy) return;
    const bad = Object.values(errors).filter(Boolean).length;
    if (bad) {
      setBanner({ kind: 'err', text: `${bad} mark${bad === 1 ? '' : 's'} need attention before saving.` });
      return;
    }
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

  const setStudentStatus = async (st, status) => {
    if (!grid?.submission?.id || statusBusy) return;
    let reason = '';
    if (status) {
      const answer = window.prompt(
        `${status === 'absent' ? 'Absent' : 'Exempt'} — reason (optional, recorded in the audit trail)`,
        st.status_reason || '',
      );
      if (answer === null) return; // cancelled: leave the saved status alone
      reason = answer.trim();
    }
    setStatusBusy(st.student_id);
    setBanner(null);
    try {
      const r = await authFetch(
        `${API}/api/secondary/score-submissions/${grid.submission.id}/student-status`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ student_id: st.student_id, status, reason }),
        },
      );
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'The status could not be saved.' });
        return;
      }
      setGrid((g) => (g ? {
        ...g,
        students: g.students.map((row) => (row.student_id === st.student_id
          ? { ...row, status: status || null, status_reason: reason }
          : row)),
      } : g));
      setBanner({
        kind: 'ok',
        text: status
          ? `${st.name} recorded ${status === 'absent' ? 'Absent (blanks count as zero)' : 'Exempt (subject omitted)'}. This decision is audited.`
          : `${st.name}'s Absent/Exempt decision was cleared.`,
      });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally {
      setStatusBusy(null);
    }
  };

  const editable = (!grid?.submission || ['draft', 'returned'].includes(grid.submission.status))
    && !grid?.term_published;
  const canSetStatus = isAdmin && editable && !!grid?.submission?.id
    && !!grid?.status_policy_approved;
  const errorCount = Object.values(errors).filter(Boolean).length;
  const missingStudents = useMemo(() => {
    if (!grid) return [];
    return grid.students.filter((st) => !st.status && grid.components.some((c) => {
      const v = values[`${st.student_id}:${c.id}`];
      return v === undefined || v === null || String(v).trim() === '';
    }));
  }, [grid, values]);
  const completeCount = grid ? grid.students.length - missingStudents.length : 0;
  const chosenCs = classSubjects.find((cs) => cs.class_subject_id === csId);
  const canAct = isAdmin || myRole === 'ExamOfficer' || !!chosenCs?.teacher_id;

  const classData = classes.map((c) => ({ value: String(c.id), label: c.display_name }));
  const subjectData = classSubjects.map((cs) => ({
    value: String(cs.class_subject_id),
    label: `${cs.subject_name}${cs.teacher_name ? ` — ${cs.teacher_name}` : ''}`,
  }));
  const termData = termOptions.map((t) => ({
    value: String(t.id),
    label: t.label,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Results · Entry"
        title="Score Entry"
        subtitle="Key in continuous assessment and examination marks. Blanks mean 'not taken' — they are never scored as zero."
      />

      {/* selectors */}
      <div className={styles.selectors}>
        <Select
          aria-label="Class arm"
          placeholder="Class arm…"
          data={classData}
          value={classId ? String(classId) : null}
          onChange={(value) => changeSelector(() => { setClassId(value ?? ''); setCsId(''); })}
        />
        <Select
          aria-label="Subject"
          placeholder="Subject…"
          data={subjectData}
          value={csId ? String(csId) : null}
          disabled={!classId}
          onChange={(value) => changeSelector(() => setCsId(value ?? ''))}
        />
        <Select
          aria-label="Term"
          placeholder="Term…"
          data={termData}
          value={termId ? String(termId) : null}
          onChange={(value) => changeSelector(() => setTermId(value ?? ''))}
        />
      </div>

      {banner && (
        <Alert
          color={banner.kind === 'ok' ? 'green' : 'red'}
          variant="light"
          radius="md"
          mb="md"
          icon={banner.kind === 'ok'
            ? <CircleCheck size={14} />
            : <AlertTriangle size={14} />}
        >
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <Text component="span" size="sm" style={{ flex: 1 }}>{banner.text}</Text>
            <button type="button" onClick={() => setBanner(null)} className={styles.dismiss}>dismiss</button>
          </Group>
        </Alert>
      )}

      {!classId || !csId || !termId ? (
        <EmptyState icon={ClipboardEdit} title="Choose a class arm, subject and term"
          hint="The entry grid opens with three selects — everything else loads itself." />
      ) : loading ? <Spinner label="Loading the grid…" />
      : !grid || grid.students.length === 0 ? (
        <EmptyState icon={ClipboardEdit} title="No students to mark"
          hint="Enrol students in this class arm first — the grid follows the registry." />
      ) : (
        <div className="doc-sheet">
          {/* status strip */}
          <div className={styles.statusStrip}>
            <span className={styles.subjectName}>{grid.subject}</span>
            <span className={styles.meta}>
              · {grid.class} · {grid.session_name || ''} Term {grid.term_number}
            </span>
            <span className={`${styles.statusPill} ${grid.submission?.status === 'returned' ? styles.statusPillWarn : ''}`}>
              <Lock size={11} /> {STATUS_LABELS[grid.submission?.status || 'draft']}
            </span>
          </div>
          {grid.submission?.status === 'returned' && grid.submission.comment && (
            <div className={styles.returnNote}>
              <b>Exam officer's note:</b> {grid.submission.comment}
            </div>
          )}

          <div className={styles.scroll}>
            <table className={`ledger ${styles.grid}`}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Admission №</th>
                  <th className={styles.center}>Status</th>
                  {grid.components.map((c) => (
                    <th key={c.id} className={styles.center} title={`Maximum ${c.max_score}`}>
                      {c.component_name}
                      <span className={styles.maxLabel}>max {c.max_score}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.students.map((st, rowIdx) => (
                  <tr key={st.student_id}>
                    <td className={styles.studentName}>{st.name}</td>
                    <td className={styles.admission}>{st.admission_number}</td>
                    <td className={styles.statusCell}>
                      {canSetStatus ? (
                        <Select
                          size="xs"
                          aria-label={`${st.name} — absence or exemption`}
                          value={st.status || ''}
                          disabled={statusBusy === st.student_id}
                          onChange={(value) => setStudentStatus(st, value || '')}
                          data={[
                            { value: '', label: '—' },
                            { value: 'absent', label: 'Absent' },
                            { value: 'exempt', label: 'Exempt' },
                          ]}
                          allowDeselect={false}
                          className={styles.statusSelect}
                          title={st.status_reason || undefined}
                        />
                      ) : st.status ? (
                        <span
                          className={`${styles.statusBadge} ${st.status === 'absent' ? styles.statusAbsent : styles.statusExempt}`}
                          title={st.status_reason || undefined}
                        >
                          {st.status === 'absent' ? 'Absent' : 'Exempt'}
                        </span>
                      ) : (
                        <span className={styles.statusNone}>—</span>
                      )}
                    </td>
                    {grid.components.map((c, colIdx) => {
                      const key = `${st.student_id}:${c.id}`;
                      const err = errors[key];
                      return (
                        <td key={c.id} className={styles.center}>
                          <input
                            inputMode="decimal"
                            disabled={!editable}
                            className={`${styles.scoreInput} ${err ? styles.scoreInputError : ''}`}
                            value={values[key] ?? ''}
                            placeholder="—"
                            aria-label={`${st.name} — ${c.component_name}`}
                            aria-invalid={!!err}
                            title={err || `Maximum ${c.max_score}`}
                            onChange={(e) => setVal(st.student_id, c.id, c.max_score, e.target.value)}
                            onPaste={(e) => handlePaste(e, rowIdx, colIdx)}
                          />
                          {err && <span className={styles.inputError}>{err}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.sheetFooter}>
            <span className={styles.footerNote}>
              {grid.term_published
                ? 'This term is published — marks are read-only. Reopen the term from Sessions & Terms before changing them.'
                : editable
                  ? 'Marks save as a draft and are audited on every change. Paste a block from Excel straight into the grid.'
                  : 'This batch is locked — it must be returned by the exam officer to change.'}
              {' · '}{completeCount} of {grid.students.length} students complete
              {errorCount > 0 ? ` · ${errorCount} mark${errorCount === 1 ? '' : 's'} need attention` : ''}
              {isAdmin && editable && !grid.status_policy_approved
                ? ' · Approve the Absent/Exempt rules in Settings to use the status column.'
                : ''}
            </span>
            {editable && (isAdmin || canAct) && (
              <Group gap="sm">
                <Button variant="ghost" icon={Save} onClick={() => save(false)} disabled={busy || !dirty || errorCount > 0}>
                  Save draft
                </Button>
                <Button icon={Send} onClick={() => setSubmitOpen(true)} disabled={busy || errorCount > 0}>
                  Submit for review
                </Button>
              </Group>
            )}
          </div>
        </div>
      )}

      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit for review"
      >
        <div className={styles.submitBody}>
          {missingStudents.length > 0 ? (
            <Alert color="yellow" variant="light" radius="md" icon={<AlertTriangle size={15} />}>
              <Text size="sm">
                <b>{missingStudents.length} student{missingStudents.length === 1 ? '' : 's'}</b> still
                have a blank component and no Absent/Exempt decision: {missingStudents.slice(0, 6).map((s) => s.name).join(', ')}
                {missingStudents.length > 6 ? ` and ${missingStudents.length - 6} more` : ''}.
                Blanks mean “not taken”; the exam officer cannot approve the batch until every
                student is complete or has a recorded decision.
              </Text>
            </Alert>
          ) : (
            <Alert color="green" variant="light" radius="md" icon={<CircleCheck size={15} />}>
              Every student is complete, or has a recorded Absent/Exempt decision.
            </Alert>
          )}
          <Text size="sm" c="dimmed">
            Once submitted, the grid locks until the exam officer returns it. The officer can see
            every mark in the batch before approving it.
          </Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="ghost" onClick={() => setSubmitOpen(false)}>Cancel</Button>
            <Button
              icon={Send}
              loading={busy}
              onClick={() => { setSubmitOpen(false); save(true); }}
            >
              Submit {missingStudents.length ? 'with blanks' : 'batch'}
            </Button>
          </Group>
        </div>
      </Modal>
    </div>
  );
}
