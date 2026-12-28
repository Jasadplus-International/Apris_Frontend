import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Alert, Paper, TextInput } from '@mantine/core';
import {
  IconFileText as ScrollText, IconFileSearch as FileSearch, IconPrinter as Printer,
  IconChevronRight as ChevronRight, IconFileDownload as FileDown,
} from '@tabler/icons-react';
import { PageHeader, Button, Spinner, EmptyState, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import { useInstitution } from '../lib/useInstitution';
import classes from './StudentTranscript.module.css';



export default function StudentTranscript({ setSlipData, setActivePage }) {
  const inst = useInstitution();
  const [studentId, setStudentId] = useState('');
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState(null);
  const [sessionNames, setSessionNames] = useState({});
  const reduce = useReducedMotion();

  // Non-fatal: only used to label session headings — fall back to the raw id.
  const loadSessionNames = async () => {
    try {
      const r = await authFetch(`${API}/api/results/sessions`);
      if (!r.ok) return;
      const rows = await r.json();
      const map = {};
      for (const s of rows) map[String(s.id)] = s.name;
      setSessionNames(map);
    } catch { /* keep the raw session ids */ }
  };

  const fetchTranscript = async () => {
    if (!studentId.trim()) return;
    setIsLoading(true); setError(null);
    loadSessionNames();
    try {
      // query param — matric numbers contain slashes that break path segments
      const response = await authFetch(`${API}/api/academic/transcript?student=${encodeURIComponent(studentId)}`);
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Server error (${response.status}): ${errorText}`);
      }
      setData(await response.json());
    } catch (err) {
      setError(`Network/system error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Academic standing is intentionally not derived here: the institution has
  // not yet confirmed how its 10-point CGPA maps onto degree classes.

  const downloadPdf = async (kind, sessionId = '') => {
    if (!studentId.trim()) return;
    setDownloading(kind);
    try {
      const r = await authFetch(`${API}/api/academic/${kind}?student=${encodeURIComponent(studentId)}` +
        (sessionId ? `&session_id=${encodeURIComponent(sessionId)}` : ''));
      if (!r.ok) throw new Error((await r.text()).slice(0, 120));
      const blob = await r.blob();
      const m = (r.headers.get('Content-Disposition') || '').match(/filename="?([^";]+)"?/);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = m?.[1] || 'ARPIS_document.pdf';
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { setError(`PDF failed: ${String(e.message || e)}`); }
    finally { setDownloading(''); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Records"
        title="Transcripts"
        subtitle="Official per-student academic transcript with sessional GPA and cumulative standing."
      />

      <Reveal>
        <Paper withBorder p="lg" mb="lg" className={classes.searchCard}>
          <TextInput
            className={classes.searchInput}
            label="Student matric number"
            ff="var(--jp-font-mono)"
            placeholder="Enter matric no and press Enter…"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchTranscript()}
          />
          <Button icon={FileSearch} onClick={fetchTranscript} disabled={isLoading}>
            {isLoading ? 'Searching…' : 'Get transcript'}
          </Button>
          <Button
            icon={FileDown}
            onClick={() => downloadPdf('transcript-pdf')}
            disabled={downloading !== '' || !data}
            variant="ghost"
          >
            {downloading === 'transcript-pdf' ? 'Building PDF…' : 'Download PDF'}
          </Button>
        </Paper>
      </Reveal>

      {error && (
        <Alert color="red" variant="light" radius="md" mb="md">{error}</Alert>
      )}

      {isLoading && <Spinner label="Fetching academic records…" />}

      {data && (
        <Reveal>
          <div className={`doc-sheet ${classes.docSheet}`}>
            {/* Institutional header */}
            <div className={classes.docHead}>
              <div className={classes.instLine}>{inst.caps_name || 'ARPIS'} · ARPIS</div>
              <h1 className={classes.docTitle}>Official Academic Transcript</h1>
            </div>

            {/* Student profile grid */}
            <div className={classes.profileGrid}>
              <div className={classes.profileCol}>
                <p><span className={classes.metaLabel}>Student name</span> — {data.profile.name}</p>
                <p><span className={classes.metaLabel}>Matriculation no</span> — <span className={classes.mono}>{data.profile.matric_no}</span></p>
              </div>
              <div className={`${classes.profileCol} ${classes.profileRight}`}>
                <p><span className={classes.metaLabel}>Department</span> — {data.profile.department}</p>
                <p><span className={classes.metaLabel}>Date of issue</span> — {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            {/* Academic sessions */}
            <div className={classes.sessions}>
              {data.sessions.map((sess, idx) => (
                <motion.div
                  key={idx}
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : idx * 0.06, duration: reduce ? 0 : 0.3 }}
                  className={classes.sessionBlock}
                >
                  <div className={classes.sessionHead}>
                    <h2 className={classes.sessionTitle}>{sessionNames[sess.session] || sess.session}</h2>
                    <div className={classes.sessionActions}>
                      <button
                        type="button"
                        className={`${classes.linkBtn} jp-no-print`}
                        onClick={() => { setSlipData({ studentId, sessionId: sess.session }); setActivePage('session-slip'); }}
                      >
                        Sessional slip <ChevronRight size={13} />
                      </button>
                      <button
                        type="button"
                        className={`${classes.pdfBtn} jp-no-print`}
                        onClick={() => downloadPdf('slip-pdf', sess.session)}
                        disabled={downloading !== ''}
                      >
                        <FileDown size={13} /> {downloading === 'slip-pdf' ? 'PDF…' : 'PDF'}
                      </button>
                    </div>
                  </div>
                  <table className="ledger">
                    <thead>
                      <tr>
                        <th>Course code</th>
                        <th>Course title</th>
                        <th className={classes.center}>Unit</th>
                        <th className={classes.center}>Score</th>
                        <th className={classes.center}>Grade</th>
                        <th className={classes.center}>Point</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sess.results.map((res, rIdx) => (
                        <tr key={rIdx}>
                          <td className={classes.courseCode}>{res.course_code}</td>
                          <td>{res.description}</td>
                          <td className={`${classes.center} ${classes.num}`}>{res.units}</td>
                          <td className={`${classes.center} ${classes.num}`}>{res.score}</td>
                          <td className={`${classes.center} ${classes.grade}`}>{res.grade}</td>
                          <td className={`${classes.center} ${classes.num}`}>{res.grade_point}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className={classes.totalsRow}>
                        <td colSpan="2" className={classes.footLabel}>Session total units</td>
                        <td className={`${classes.center} ${classes.num}`}>{sess.total_units}</td>
                        <td colSpan="2" className={classes.footLabel}>Session GPA</td>
                        <td className={`${classes.center} ${classes.num} ${classes.grade}`}>{sess.gpa}</td>
                      </tr>
                    </tfoot>
                  </table>
                </motion.div>
              ))}
            </div>

            {/* Final summary — standing band withheld until the institution
                confirms how its CGPA scale maps to degree classes */}
            <div className={classes.summary}>
              <div>
                <p className={classes.summaryLabel}>Cumulative GPA</p>
                <p className={classes.summaryValue}>{data.cgpa}</p>
              </div>
            </div>

            <div className={classes.printRow}>
              <Button variant="ghost" icon={Printer} onClick={() => window.print()} className="jp-no-print">Print</Button>
            </div>
          </div>
        </Reveal>
      )}

      {!data && !isLoading && (
        <div className="doc-sheet">
          <EmptyState icon={ScrollText} title="No transcript loaded" hint="Enter a student matric number above to pull the official record." />
        </div>
      )}
    </div>
  );
}
