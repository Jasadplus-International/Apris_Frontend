import { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  IconArrowLeft as ArrowLeft, IconPrinter as Printer, IconFileAlert as FileWarning,
} from '@tabler/icons-react';
import { Button, Spinner, EmptyState } from '../components/ui';
import { API, authFetch } from '../lib/api';
import { useInstitution } from '../lib/useInstitution';
import classes from './StudentSessionSlip.module.css';



export default function StudentSessionSlip({ studentId, sessionId, onBack }) {
  const inst = useInstitution();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionName, setSessionName] = useState(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const fetchSlip = async () => {
      if (!studentId || !sessionId) {
        setError('Missing student or session information.');
        setIsLoading(false);
        return;
      }
      try {
        // query param — matric numbers contain slashes that break path segments
        const response = await authFetch(`${API}/api/academic/transcript?student=${encodeURIComponent(studentId)}&session_id=${encodeURIComponent(sessionId)}`);
        if (!response.ok) throw new Error(await response.text());
        setData(await response.json());
        // the sessions[].session value is the session UUID — resolve it to the human name for the header
        authFetch(`${API}/api/results/sessions`)
          .then((r) => (r.ok ? r.json() : []))
          .then((rows) => setSessionName(rows.find((s) => String(s.id) === String(sessionId))?.name || null))
          .catch(() => {});
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchSlip();
  }, [studentId, sessionId]);

  if (isLoading) return <Spinner label="Generating sessional slip…" />;

  if (error) {
    return (
      <div className={`doc-sheet ${classes.errorSheet}`}>
        <EmptyState
          icon={FileWarning}
          title="Sessional slip unavailable"
          hint={error}
          action={<Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Back to transcript</Button>}
        />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className={classes.wrap}>
      <button type="button" onClick={onBack} className={`${classes.backBtn} jp-no-print`}>
        <ArrowLeft size={15} className={classes.backIcon} /> Back to transcript
      </button>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={classes.sheet}
      >
        {/* Header */}
        <div className={classes.sheetHead}>
          {inst.logo_src && (
            <img src={inst.logo_src} alt={`${inst.caps_name || 'Institution'} logo`} className={classes.instLogo} />
          )}
          <div className={classes.instLine}>{inst.caps_name || 'ARPIS'} · ARPIS</div>
          <h1 className={classes.sheetTitle}>Sessional Result Slip</h1>
        </div>

        {/* Profile */}
        <div className={classes.profileGrid}>
          <div className={classes.profileCol}>
            <p><span className={classes.metaLabel}>Student</span> — {data.profile.name}</p>
            <p><span className={classes.metaLabel}>Matric no</span> — <span className={classes.mono}>{data.profile.matric_no}</span></p>
          </div>
          <div className={`${classes.profileCol} ${classes.profileRight}`}>
            <p><span className={classes.metaLabel}>Department</span> — {data.profile.department}</p>
            <p><span className={classes.metaLabel}>Session</span> — {sessionName || data.sessions[0]?.session}</p>
          </div>
        </div>

        {/* Results table */}
        <table className={`ledger ${classes.slipTable}`}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Course title</th>
              <th className={classes.center}>Unit</th>
              <th className={classes.center}>Score</th>
              <th className={classes.center}>Grade</th>
            </tr>
          </thead>
          <tbody>
            {data.sessions[0]?.results.map((res, idx) => (
              <tr key={idx}>
                <td className={classes.courseCode}>{res.course_code}</td>
                <td>{res.description}</td>
                <td className={classes.center}>{res.units}</td>
                <td className={classes.center}>{res.score}</td>
                <td className={`${classes.center} ${classes.grade}`}>{res.grade}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={classes.totalsRow}>
              <td colSpan="2" className={classes.footLabel}>Session GPA</td>
              <td colSpan="3" className={`${classes.center} ${classes.gpa}`}>{data.sessions[0]?.gpa}</td>
            </tr>
          </tfoot>
        </table>

        <div className={classes.footRow}>
          <p className={classes.footNote}>This is an electronically generated document and does not require a signature.</p>
          <Button variant="ghost" icon={Printer} onClick={() => window.print()} className="jp-no-print">Print</Button>
        </div>
      </motion.div>
    </div>
  );
}
