import { useState, useEffect, useCallback } from 'react';
import {
  Alert, Paper, Select, SimpleGrid, TextInput,
} from '@mantine/core';
import {
  IconRepeat as Repeat, IconDownload as Download, IconSearch as Search,
  IconHistory as History, IconCircleX as CircleX,
} from '@tabler/icons-react';
import { PageHeader, StatCard, Spinner, EmptyState, Button, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import classes from './CarryOvers.module.css';

const statusChip = (s) =>
  s === 'cleared' ? classes.chipCleared : s === 'active' ? classes.chipActive : classes.chipNeutral;

export default function CarryOvers() {
  const [rows, setRows] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [status, setStatus] = useState('active');
  const [sessionId, setSessionId] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState(''); // debounced copy of q — feeds fetchRows
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // per-student extraction (old records, easily readable back out)
  const [lookupId, setLookupId] = useState('');
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    authFetch(`${API}/api/results/sessions`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSessions(Array.isArray(d) ? d : []))
      .catch(() => setSessions([]));
  }, []);

  const fetchRows = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const p = new URLSearchParams({ status: status || 'all' });
      if (sessionId) p.set('session_id', sessionId);
      if (query.trim()) p.set('q', query.trim());
      const r = await authFetch(`${API}/api/results/carryovers?${p}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setError('Failed to load carry-overs. Reload the page, or contact your administrator if this persists.');
      setRows([]);
    }
    setLoading(false);
  }, [status, sessionId, query]);

  // debounce the search box — one refetch 250ms after typing settles
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  // fetch on the next tick: the request sets loading/error state, so starting it
  // from a timer callback keeps the effect body free of synchronous state updates
  useEffect(() => {
    const t = setTimeout(fetchRows, 0);
    return () => clearTimeout(t);
  }, [fetchRows]);

  const downloadCsv = async () => {
    try {
      const r = await authFetch(`${API}/api/results/carryovers/export`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'carryovers.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) { console.error('Export failed:', e); }
  };

  const fetchHistory = async (e) => {
    e?.preventDefault();
    const id = lookupId.trim();
    if (!id) return;
    setHistoryLoading(true); setHistoryError(null); setHistory(null);
    try {
      const r = await authFetch(`${API}/api/results/student-attempt-history?student=${encodeURIComponent(id)}`);
      if (r.status === 404) { setHistoryError('No student with that matric number.'); return; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setHistory(await r.json());
    } catch {
      setHistoryError('Extraction failed. Check your connection and try again.');
    }
    setHistoryLoading(false);
  };

  const active = rows.filter((r) => r.status === 'active').length;
  const worst = rows.reduce((m, r) => Math.max(m, r.repeats || 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Registry"
        title="Carry-overs"
        subtitle="Every student who failed a course — a counter of repeats per course, session by session. Cleared ones are kept as history, never deleted."
        actions={<Button variant="ghost" icon={Download} onClick={downloadCsv}>Export CSV</Button>}
      />

      <Reveal>
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md" mb="lg">
          <StatCard icon={CircleX} label="Active carry-overs" value={active}
            note={status === 'cleared' ? 'listing cleared rows' : 'shown in broadsheets'} />
          <StatCard icon={Repeat} label={status === 'all' ? 'Records tracked' : 'Rows shown'} value={rows.length}
            note="one record per student + course" delay={0.06} />
          <StatCard icon={History} label="Highest repeat count" value={worst}
            note="most repeats of one course" delay={0.12} />
        </SimpleGrid>
      </Reveal>

      <Reveal delay={0.08}>
        <Paper withBorder p="lg" mb="lg">
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
            <Select
              label="Show"
              allowDeselect={false}
              data={[
                { value: 'active', label: 'Active (not yet cleared)' },
                { value: 'cleared', label: 'Cleared (history)' },
                { value: 'all', label: 'All records' },
              ]}
              value={status}
              onChange={(value) => setStatus(value ?? '')}
            />
            <Select
              label="Failed in session"
              placeholder="Any session"
              clearable
              data={sessions.map((s) => ({ value: String(s.id), label: s.name }))}
              value={sessionId === '' ? null : sessionId}
              onChange={(value) => setSessionId(value ?? '')}
            />
            <TextInput
              label="Search"
              placeholder="Matric, name or course code…"
              leftSection={<Search size={15} />}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </SimpleGrid>
        </Paper>
      </Reveal>

      {error && (
        <Alert color="red" variant="light" radius="md" mb="lg">{error}</Alert>
      )}

      {loading ? (
        <Spinner label="Loading carry-over records…" />
      ) : rows.length === 0 ? (
        <Reveal>
          <div className="doc-sheet">
            <EmptyState icon={Repeat} title="No carry-overs here"
              hint="Nothing matches this filter — marks below 40 in Result Entry create these records automatically." />
          </div>
        </Reveal>
      ) : (
        <Reveal>
          <div className={`doc-sheet ${classes.listSheet}`}>
            <table className="ledger">
              <thead>
                <tr>
                  <th>Matric No</th>
                  <th>Student</th>
                  <th>Course</th>
                  <th className={classes.center}>Repeat counter</th>
                  <th>Failed in</th>
                  <th className={classes.center}>Status</th>
                  <th>Remark</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={classes.matric}>{r.matric_no}</td>
                    <td>
                      {r.name}
                      <span className={classes.levelTag}>{r.level}</span>
                    </td>
                    <td>
                      <span className={classes.courseCode}>{r.course_code}</span>
                      <span className={classes.courseDesc}>{r.course_description}</span>
                    </td>
                    <td className={classes.center}>
                      <span className={`stamp ${r.repeats > 0 ? classes.chipFail : classes.chipMuted}`}>
                        {r.repeats}×&nbsp;repeated
                      </span>
                      {r.attempts > 1 && (
                        <div className={classes.attemptNote}>{r.attempts} attempts</div>
                      )}
                    </td>
                    <td className={classes.sessionCell}>
                      {r.sessions.length ? r.sessions.map((s) => s.name).join(', ') : r.last_session}
                    </td>
                    <td className={classes.center}>
                      <span className={`stamp ${statusChip(r.status)}`}>{r.status === 'cleared' ? `cleared${r.cleared_session ? ` in ${r.cleared_session}` : ''}` : r.status}</span>
                    </td>
                    <td className={classes.remarkCell}>{r.remark || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      )}

      {/* Extract a student's old records — the per-student counter check */}
      <Reveal>
        <div className={`doc-sheet ${classes.historyPanel}`}>
          <div className={classes.historyHead}>
            <p className={classes.historyTitle}>
              <History size={16} className={classes.historyIcon} /> A student's recorded history
            </p>
            <p className={classes.historyLead}>
              Reads every old record back out of the database for one student — attempts, scores and
              whether each course was failed in an existing session.
            </p>
            <form onSubmit={fetchHistory} className={classes.historyForm}>
              <TextInput
                className={classes.historyInput}
                ff="var(--jp-font-mono)"
                placeholder="Matric number (e.g. A1/001)"
                aria-label="Matric number"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
              />
              <Button type="submit" icon={Search} disabled={historyLoading || !lookupId.trim()}>
                {historyLoading ? 'Reading…' : 'Extract'}
              </Button>
            </form>
          </div>

          {historyError && (
            <div className={classes.historyError}>{historyError}</div>
          )}
          {history && (
            <div className={classes.historyBody}>
              <p className={classes.historyProfile}>
                <span className={classes.histName}>{history.profile.name}</span>
                <span className={classes.histMatric}>{history.profile.matric_no}</span>
                {history.profile.level && <span className={classes.histLevel}>{history.profile.level}</span>}
              </p>

              {history.courses.length > 0 && (
                <table className={`ledger ${classes.subTable}`}>
                  <thead>
                    <tr><th>Course</th><th className={classes.center}>Attempts</th>
                      <th>Failed in sessions</th><th className={classes.center}>Standing</th></tr>
                  </thead>
                  <tbody>
                    {history.courses.map((c) => (
                      <tr key={c.course_code}>
                        <td>
                          <span className={classes.courseCode}>{c.course_code}</span>
                          <span className={classes.courseDesc}>{c.course_description}</span>
                        </td>
                        <td className={`${classes.center} ${classes.attemptsCell}`}>
                          {c.attempts}{c.repeats > 0 && <span className={classes.repeatNote}> ({c.repeats} repeat{c.repeats === 1 ? '' : 's'})</span>}
                        </td>
                        <td className={classes.sessionCell}>{c.failed_sessions.length ? c.failed_sessions.join(', ') : <span className={classes.passMark}>—</span>}</td>
                        <td className={classes.center}>
                          <span className={`stamp ${c.status === 'cleared' ? classes.chipCleared : c.status === 'active' ? classes.chipFail : classes.chipMuted}`}>
                            {c.status === '-' ? 'not graded' : c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {history.sessions.map((s) => (
                <div key={s.session} className={classes.sessionGroup}>
                  <p className={classes.sessionHeading}>{s.session}</p>
                  <table className="ledger">
                    <thead>
                      <tr><th>Course</th><th>Score</th><th className={classes.center}>Grade</th></tr>
                    </thead>
                    <tbody>
                      {s.results.map((res, i) => (
                        <tr key={i}>
                          <td className={classes.courseCode}>{res.course_code}</td>
                          <td className={classes.scoreCell}>
                            {res.score < 0 ? res.grade : res.score}
                          </td>
                          <td className={`${classes.center} stamp ${res.passed ? classes.chipPass : classes.chipFail}`}>
                            {res.grade}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>
      </Reveal>
    </div>
  );
}
