import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Button, Select } from '@mantine/core';
import {
  IconPrinter as Printer,
  IconAward as Award,
  IconUser as User,
  IconAlertTriangle as AlertTriangle,
} from '@tabler/icons-react';
import { PageHeader, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import classes from './PortalPage.module.css';

const VERDICT_LABELS = {
  promoted: 'Admitted to the next class',
  promoted_on_trial: 'Promoted on trial',
  advised_to_repeat: 'Advised to repeat',
};

/** The student portal — only the signed-in student's own published results. */
export default function PortalPage() {
  const reduce = useReducedMotion();
  const [data, setData] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(false);
  const [printErr, setPrintErr] = useState(null); // {termId, text}
  const [wards, setWards] = useState([]);
  const [ward, setWard] = useState('');

  const load = useCallback(async (studentId = '') => {
    setLoading(true);
    setLoadErr(false);
    const q = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
    try {
      const [r, o] = await Promise.all([
        authFetch(`${API}/api/secondary/portal/results${q}`),
        authFetch(`${API}/api/secondary/portal/overview${q}`),
      ]);
      if (r.ok) setData(await r.json());
      if (o.ok) setOverview(await o.json());
      setLoadErr(!r.ok || !o.ok);
    } catch {
      setLoadErr(true);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const w = await authFetch(`${API}/api/secondary/portal/wards`);
        if (w.ok) {
          const d = await w.json();
          const list = d.wards || [];
          setWards(list);
          setWard(list[0]?.student_id || '');
          if (list.length) return;
        }
      } catch { /* fall through to the single-record fetch */ }
      queueMicrotask(() => load(''));
    })();
  }, [load]);

  useEffect(() => {
    if (ward) queueMicrotask(() => load(ward));
  }, [ward, load]);

  const printCard = async (res) => {
    setPrintErr(null);
    try {
      const r = await authFetch(`${API}/api/secondary/results/student/${data.profile.student_id}/report-card.pdf?term_id=${res.term_id}`);
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        setPrintErr({ termId: res.term_id, text: d?.detail || 'The report card could not be opened.' });
        return;
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.profile.admission_number.replace(/[^A-Za-z0-9]+/g, '_')}_term_${res.term}_report_card.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setPrintErr({ termId: res.term_id, text: 'Could not reach the server.' });
    }
  };

  if (loading) return <Spinner label="Loading your records…" />;
  if (loadErr) {
    return (
      <div>
        <PageHeader eyebrow="Student Portal" title="My Records" />
        <EmptyState icon={AlertTriangle} title="Could not load your results"
          hint="Something went wrong reaching the school's server. Try again."
          action={<Button onClick={() => load(ward)}>Retry</Button>} />
      </div>
    );
  }
  if (!data || !overview) {
    return <EmptyState icon={User} title="Your records will appear here"
      hint="They are published by the school office once the term is complete. Check back soon." />;
  }

  const { profile, attendance, subjects } = overview;

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="My Records"
        subtitle={`${profile.name} · ${profile.admission_number} · ${profile.class}`}
      />

      {wards.length > 1 && (
        <div className={classes.wardBar}>
          <Select
            label="Viewing"
            data={wards.map((w) => ({
              value: w.student_id,
              label: `${w.name} · ${w.class} · ${w.admission_number}`,
            }))}
            value={ward}
            onChange={(value) => value && setWard(value)}
            allowDeselect={false}
            aria-label="Choose a child"
            className={classes.wardSelect}
          />
        </div>
      )}

      {/* my record strip */}
      <div className={classes.tiles}>
        <div className={classes.tile}>
          <div className={classes.tileLabel}>Subjects offered</div>
          <div className={classes.tileValue}>{subjects?.length ?? '—'}</div>
          <div className={classes.tileNote}>{subjects?.slice(0, 3).join(', ')
            || 'No subjects mapped yet'}{subjects?.length > 3 ? '…' : ''}</div>
        </div>
        <div className={classes.tile}>
          <div className={classes.tileLabel}>Attendance
            {attendance ? ` · Term ${attendance.term}` : ''}</div>
          <div className={classes.tileValue}>
            {attendance && (attendance.days_present ?? '') !== '' ? `${attendance.days_present}` : '—'}
          </div>
          <div className={classes.tileNote}>
            {attendance ? `days present · ${attendance.days_absent ?? 0} absent` : 'publishes with the term’s report card'}
          </div>
        </div>
        <div className={classes.tile}>
          <div className={classes.tileLabel}>Published reports</div>
          <div className={classes.tileValue}>{data.results.length}</div>
          <div className={classes.tileNote}>terms available below</div>
        </div>
      </div>

      {data.results.length === 0 ? (
        <EmptyState icon={Award} title="No published results yet"
          hint="Your report cards appear here the moment the school publishes the term." />
      ) : (
        <div className={classes.terms}>
          {data.results.map((res, i) => (
            <motion.div key={res.term_id}
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : Math.min(i * 0.06, 0.4) }}
              className={classes.termCard}
            >
              <div className={classes.termHead}>
                <span className={classes.termTitle}>
                  {res.session} · Term {res.term}
                </span>
                {res.position && (
                  <span className={classes.pill}>
                    Position {res.position} of {res.class_size}
                  </span>
                )}
                {res.average != null && (
                  <span className={classes.average}>Average {res.average}%</span>
                )}
                <Button
                  variant="light"
                  color="red"
                  size="sm"
                  className={classes.printBtn}
                  leftSection={<Printer size={14} />}
                  onClick={() => printCard(res)}
                >
                  Print report card
                </Button>
                {printErr?.termId === res.term_id && (
                  <span className={classes.printError}>{printErr.text}</span>
                )}
              </div>
              {/* printable via the staff route only when the backend knows the student id */}
              <TermTable res={res} offered={overview.subjects} />
              {res.promotion_verdict && (
                <div className={classes.verdict}>
                  {VERDICT_LABELS[res.promotion_verdict] || res.promotion_verdict}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function TermTable({ res, offered = [] }) {
  const componentNames = [];
  for (const s of res.subjects) {
    for (const n of Object.keys(s.component_scores || {})) {
      if (!componentNames.includes(n)) componentNames.push(n);
    }
  }
  const published = new Set(res.subjects.map((s) => s.subject));
  const pending = offered.filter((name) => !published.has(name));
  return (
    <div className={classes.subjectList}>
      {res.subjects.map((s) => (
        <div key={s.subject} className={classes.subject}>
          <div className={classes.subjectTop}>
            <span className={classes.subjectName}>{s.subject}</span>
            <span className={`${classes.grade} ${s.is_credit === false ? classes.gradeFail : classes.gradePass}`}>
              {s.grade}
            </span>
          </div>
          <div className={classes.componentGrid}>
            {componentNames.map((n) => (
              <div key={n} className={classes.component}>
                <span className={classes.componentName}>{n}</span>
                <span className={classes.componentValue}>{s.component_scores?.[n] ?? '—'}</span>
              </div>
            ))}
            <div className={`${classes.component} ${classes.componentTotal}`}>
              <span className={classes.componentName}>Total</span>
              <span className={classes.componentValue}>{s.total}</span>
            </div>
          </div>
          <div className={classes.subjectFoot}>{s.remark}</div>
        </div>
      ))}
      {pending.length > 0 && (
        <div className={classes.pendingRow}>
          <b>Not in this publication:</b> {pending.join(', ')}. Ask the school office if these
          results are still being processed.
        </div>
      )}
      {res.attendance && (
        <div className={classes.attendanceLine}>
          Attendance: <b>{res.attendance.days_present ?? 0}</b> present,{' '}
          <b>{res.attendance.days_absent ?? 0}</b> absent
          {res.attendance.source === 'register' ? ' (from the daily register)' : ''}
        </div>
      )}
      {(res.teacher_remark || res.principal_remark) && (
        <div className={classes.remarks}>
          {res.teacher_remark && (
            <p><span>Class teacher</span>{res.teacher_remark}</p>
          )}
          {res.principal_remark && (
            <p><span>Principal</span>{res.principal_remark}</p>
          )}
        </div>
      )}
    </div>
  );
}
