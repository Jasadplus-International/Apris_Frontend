import { useState, useEffect, useRef } from 'react';
import {
  Alert, Paper, SimpleGrid, Table, TextInput, Select,
} from '@mantine/core';
import {
  IconClipboardList as ClipboardList, IconAlertTriangle as AlertTriangle,
  IconHistory as History, IconInfoCircle as Info,
} from '@tabler/icons-react';
import { PageHeader, Spinner, EmptyState, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import classes from './ResultEntry.module.css';


const gradeColor = (g) =>
  g === 'DNR' || g === 'AB' ? classes.gradeMuted
    : g === 'F' ? classes.gradeFail : g === 'E' ? classes.gradeWarn : classes.gradePass;

// legacy ARPIS special codes travel as REAL score values: -1 = DNR (did not
// register / deferred), -2 = AB (absent) — backend grades them DNR/AB with 0 points
const isSpecialCode = (n) => n === -1 || n === -2;

// a COMPLETE decimal literal — the only shape of text ever parsed or sent.
// parseFloat must not gate saves because it accepts prefixes ('-1abc' → -1,
// 'abc' → 0) and that has silently wiped real marks.
const COMPLETE_DECIMAL = /^-?\d+(\.\d+)?$/;
// half-typed shapes that can still become a complete literal ('-', '.', '-.',
// '4.', '-4.', …) — held as raw text, never parsed, never sent
const PARTIAL_DECIMAL = /^-?\d*\.?\d*$/;

// tri-state for one field: 'ok' (parses to a number; '' is a blank mark),
// 'typing' (half-typed decimal, still incomplete), 'invalid' (malformed text)
const scoreState = (v) => {
  if (typeof v === 'number') return 'ok';
  const t = (v ?? '').trim();
  if (t === '' || COMPLETE_DECIMAL.test(t)) return 'ok';
  if (PARTIAL_DECIMAL.test(t)) return 'typing';
  return 'invalid';
};

// numeric view of a field for totals/previews/saves — incomplete or invalid
// entries contribute 0 here (as a half-typed '-.' always did); saveScore's
// guard is what actually bars them from reaching the backend
const scoreValue = (v) => {
  if (typeof v === 'number') return v;
  const t = (v ?? '').trim();
  return COMPLETE_DECIMAL.test(t) ? parseFloat(t) : 0;
};

// a score the lecturer has not entered yet — kept blank (never coerced to 0)
const isBlank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

// assessment maxima — a blank field passes; only a real mark must sit in band
const FIELD_MAX = { course_work: 30, exam_score: 70 };

export default function ResultEntry() {
  const [courses, setCourses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedSession, setSelectedSession] = useState('');
  const [students, setStudents] = useState([]);
  const [changes, setChanges] = useState([]);
  const [showChanges, setShowChanges] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // autosave bookkeeping — one debounced save per row, failing saves surfaced
  const [saveErrors, setSaveErrors] = useState({});   // registration_id -> last error detail
  const [invalidScores, setInvalidScores] = useState({}); // `regId:field` -> out-of-range
  const studentsRef = useRef(students);
  const saveTimers = useRef({});
  // the debounce timer's closure captures the course at edit time — this ref
  // lets a late save tell whether the lecturer has since moved to another course
  const courseRef = useRef(selectedCourse);
  useEffect(() => { studentsRef.current = students; }, [students]);
  useEffect(() => { courseRef.current = selectedCourse; }, [selectedCourse]);
  useEffect(() => () => {
    // flush, don't drop: a mark typed less than 700ms before navigating away
    // still saves. Each pending timer is cleared before its save fires by
    // hand, so nothing is sent twice; saveScore itself skips rows whose
    // entries are still incomplete or whose course has since changed.
    Object.values(saveTimers.current).forEach(p => {
      clearTimeout(p.timer);
      saveScoreRef.current(p.regId, p.changedFrom, p.course);
    });
    saveTimers.current = {};
  }, []);

  const fetchChanges = async () => {
    if (!selectedCourse) { setChanges([]); return; }
    try {
      const r = await authFetch(`${API}/api/results/change-log?course_id=${selectedCourse}`);
      setChanges(r.ok ? await r.json() : []);
    } catch { setChanges([]); }
  };

  useEffect(() => { fetchSessions(); }, []);

  const fetchCourses = async (sessionId) => {
    try {
      // Only courses that actually have registrations in this session,
      // with their registered-student count (keeps the dropdown meaningful)
      const q = sessionId ? `?session_id=${sessionId}` : '';
      const res = await authFetch(`${API}/api/results/courses-with-regs${q}`);
      const data = await res.json();
      setCourses(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Error fetching courses:', e);
      setCourses([]);
    }
  };

  const fetchSessions = async () => {
    try {
      const data = await (await authFetch(`${API}/api/results/sessions`)).json();
      setSessions(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length > 0) setSelectedSession(data[0].id);
    } catch (e) {
      console.error('Error fetching sessions:', e);
      setSessions([]);
    }
  };

  useEffect(() => {
    if (selectedCourse && selectedSession) { fetchStudents(); fetchChanges(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourse, selectedSession]);

  useEffect(() => {
    if (selectedSession) {
      setSelectedCourse('');
      fetchCourses(selectedSession);
    } else {
      setCourses([]);
    }
  }, [selectedSession]);

  const fetchStudents = async () => {
    setLoading(true); setError(null);
    try {
      const response = await authFetch(`${API}/api/results/students-by-course?course_id=${selectedCourse}&session_id=${selectedSession}`);
      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      const list = Array.isArray(data) ? data : [];
      setStudents(list.map(s => ({
        ...s,
        // null means "no mark entered yet" — keep it blank so editing the other
        // field never persists a 0 here
        course_work: s.course_work ?? '',
        exam_score: s.exam_score ?? '',
      })));
      setSaveErrors({});
      setInvalidScores({});
    } catch (e) {
      console.error('Error fetching students:', e);
      setStudents([]);
      setError('Failed to load students. Reload the page, or contact your administrator if this persists.');
    }
    setLoading(false);
  };

  const handleScoreChange = (regId, field, value) => {
    const raw = (value ?? '').trim();
    // strict contract: '' stays blank (never 0); a half-typed decimal ('-', '.',
    // '-.', '4.') stays raw text until the literal completes; ONLY complete
    // decimal literals are parsed — '-1abc', '0x3', 'abc', 'NaN' and other
    // malformed text are invalid (red field + amber banner) and never sent
    const state = scoreState(raw);
    const numValue = state === 'ok' ? (raw === '' ? '' : scoreValue(raw)) : raw;
    const prev = students.find(s => s.registration_id === regId);
    const changedFrom = prev ? { course_work: prev.course_work, exam_score: prev.exam_score } : null;
    const updatedStudents = students.map(s =>
      s.registration_id === regId ? { ...s, [field]: numValue } : s);
    setStudents(updatedStudents);

    const key = `${regId}:${field}`;
    if (state === 'typing') {
      // nothing to save or validate yet — drop any pending save so it can't
      // fire with the half-typed text, and un-flag any earlier invalid entry
      clearTimeout(saveTimers.current[regId]?.timer);
      setInvalidScores(prev => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    // Guard per assessment: course work 0–30, exam 0–70, and 0 stays a plain
    // score; exactly -1 (DNR) or -2 (AB) are the legacy codes the backend
    // accepts. A blank field is allowed — it simply has no mark yet.
    // Everything else — malformed text, other negatives, decimals like -0.5,
    // any mark above its assessment maximum — is marked red and never sent.
    const limit = FIELD_MAX[field];
    const outOfRange = state === 'invalid' ||
      (state === 'ok' && numValue !== '' &&
        !((numValue >= 0 && numValue <= limit) || isSpecialCode(numValue)));
    setInvalidScores(prev => {
      const next = { ...prev };
      if (outOfRange) next[key] = true; else delete next[key];
      return next;
    });
    if (outOfRange) {
      clearTimeout(saveTimers.current[regId]?.timer);
      return;
    }

    // Debounced save per row — both fields travel together on settle; the
    // payload is kept alongside the timer so an unmount can flush it (below)
    clearTimeout(saveTimers.current[regId]?.timer);
    saveTimers.current[regId] = {
      timer: setTimeout(() => {
        delete saveTimers.current[regId];
        saveScore(regId, changedFrom, selectedCourse);
      }, 700),
      regId, changedFrom, course: selectedCourse,
    };
  };

  const saveScore = async (regId, changedFrom, savedCourse) => {
    const student = studentsRef.current.find(s => s.registration_id === regId);
    if (!student) return;
    // either field half-typed or invalid — nothing incomplete may reach the
    // backend; the next keystroke on that field re-arms the debounced autosave
    if (scoreState(student.course_work) !== 'ok' || scoreState(student.exam_score) !== 'ok') return;
    // nothing entered in either field — nothing to persist
    if (isBlank(student.course_work) && isBlank(student.exam_score)) return;
    // the row was edited while course A was selected but the lecturer has since
    // moved to course B — drop the late result instead of misattributing it
    if (savedCourse !== courseRef.current) return;
    try {
      const res = await authFetch(`${API}/api/results/save-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // a blank field travels as null — never as an invented 0 for a mark the
        // lecturer has not entered
        body: JSON.stringify({
          registration_id: regId,
          course_work: isBlank(student.course_work) ? null : scoreValue(student.course_work),
          exam_score: isBlank(student.exam_score) ? null : scoreValue(student.exam_score),
        }),
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const j = await res.json();
          if (typeof j?.detail === 'string') detail = j.detail;
          else if (Array.isArray(j?.detail)) detail = j.detail.map(d => d?.msg || JSON.stringify(d)).join('; ');
        } catch { /* plain status */ }
        setSaveErrors(prev => ({ ...prev, [regId]: detail }));
        return;
      }
      setSaveErrors(prev => {
        if (!(regId in prev) ) return prev;
        const next = { ...prev };
        delete next[regId];
        return next;
      });
      // refresh the audit panel shortly after an actual change lands
      const wasChanged = changedFrom &&
        (scoreValue(changedFrom.course_work) !== scoreValue(student.course_work) ||
          scoreValue(changedFrom.exam_score) !== scoreValue(student.exam_score));
      if (wasChanged) setTimeout(fetchChanges, 400);
    } catch (e) {
      console.error('Autosave failed:', e);
      setSaveErrors(prev => ({ ...prev, [regId]: (e && e.message) || 'network error' }));
    }
  };

  // the unmount flush (above) fires through this ref so it always reaches the
  // latest saveScore closure, not the one captured on first render
  const saveScoreRef = useRef();
  saveScoreRef.current = saveScore;

  // leaving a field commits its pending edit at once instead of waiting out
  // the debounce; no timer, no save (nothing valid changed)
  const flushSave = (regId) => {
    const pending = saveTimers.current[regId];
    if (!pending) return;
    clearTimeout(pending.timer);
    delete saveTimers.current[regId];
    saveScore(pending.regId, pending.changedFrom, pending.course);
  };

  // mirrors the backend's grade logic (academic.py _pdf_data): a -1 cw/ex
  // grades DNR, a -2 grades AB, and -1 wins if both appear — the letter is
  // stamped straight through rather than computed from the total
  const calculatePreviewGrade = (cw, exam) => {
    const cwV = scoreValue(cw), exV = scoreValue(exam);
    if (cwV === -1 || exV === -1) return 'DNR';
    if (cwV === -2 || exV === -2) return 'AB';
    const t = cwV + exV;
    if (t >= 70) return 'A'; if (t >= 60) return 'B'; if (t >= 50) return 'C';
    if (t >= 45) return 'D'; if (t >= 40) return 'E'; return 'F';
  };

  const invalidStudents = students.filter(s =>
    Object.keys(invalidScores).some(k => k.startsWith(`${s.registration_id}:`)));
  const saveErrorList = Object.entries(saveErrors);

  const sessionOptions = sessions.map(s => ({ value: String(s.id), label: s.name }));
  const courseOptions = courses.map(c => ({
    value: String(c.id),
    label: `${c.code} — ${c.description} (${c.registered} registered)`,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Capture"
        title="Result Entry"
        subtitle="Score capture with live totals and grades. Marks below 40 raise a carry-over automatically."
      />

      {error && (
        <Alert
          color="red"
          variant="light"
          radius="md"
          mb="md"
          icon={<AlertTriangle size={17} />}
          className={classes.banner}
        >
          {error}
        </Alert>
      )}

      {invalidStudents.length > 0 && (
        <Alert
          color="yellow"
          variant="light"
          radius="md"
          mb="md"
          icon={<AlertTriangle size={17} />}
          className={classes.banner}
        >
          <span>
            Out-of-range mark{invalidStudents.length === 1 ? '' : 's'} — not saved for{' '}
            {invalidStudents.map(s => s.name).join(', ')}. Course work must be 0–30 and exam 0–70, or the special codes -1 (DNR) / -2 (AB).
          </span>
        </Alert>
      )}

      {saveErrorList.length > 0 && (
        <Alert
          color="red"
          variant="light"
          radius="md"
          mb="md"
          icon={<AlertTriangle size={17} />}
          className={classes.banner}
        >
          <div className={classes.saveErrorHead}>
            Autosave failing for {saveErrorList.length} student row{saveErrorList.length === 1 ? '' : 's'}
          </div>
          <div className={classes.saveErrorDetail}>Last error: {saveErrorList[saveErrorList.length - 1][1]}</div>
        </Alert>
      )}

      <Reveal>
        <Paper withBorder p="lg" mb="md">
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <Select
              label="Academic session"
              placeholder="Select session…"
              clearable
              data={sessionOptions}
              value={selectedSession === '' ? null : String(selectedSession)}
              onChange={(value) => setSelectedSession(value ?? '')}
            />
            <Select
              label="Course"
              placeholder={courses.length === 0
                ? 'No courses with registrations in this session'
                : 'Select course…'}
              clearable
              data={courseOptions}
              value={selectedCourse === '' ? null : String(selectedCourse)}
              onChange={(value) => setSelectedCourse(value ?? '')}
            />
          </SimpleGrid>
        </Paper>
      </Reveal>

      {loading ? (
        <Spinner label="Loading registered students…" />
      ) : students.length === 0 ? (
        <Reveal>
          <div className="doc-sheet">
            <EmptyState icon={ClipboardList}
              title={selectedCourse ? 'No students in this course session' : 'No course selected'}
              hint={selectedCourse
                ? 'No registrations for this course in the chosen session — try another course or session.'
                : 'Sessions without registrations are excluded — pick a different session above.'} />
          </div>
        </Reveal>
      ) : (
        <Reveal>
          <div className={`doc-sheet ${classes.marksSheet}`}>
            <div className={classes.hintRow}>
              <Info size={13} className={classes.hintIcon} />
              <span>Type <span className={classes.code}>-1</span> = DNR · <span className={classes.code}>-2</span> = AB (absent) — graded as such, not failed on the total.</span>
            </div>
            <div className={classes.marksScroll}>
              <Table
                className={classes.marks}
                verticalSpacing="xs"
                stickyHeader
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Matric No</Table.Th>
                    <Table.Th>Student name</Table.Th>
                    <Table.Th>Course work <span className={classes.colHint}>(max 30)</span></Table.Th>
                    <Table.Th>Exam <span className={classes.colHint}>(max 70)</span></Table.Th>
                    <Table.Th className={classes.center}>Total</Table.Th>
                    <Table.Th className={classes.center}>Grade</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {students.map((s) => (
                    <Table.Tr key={s.registration_id}>
                      <Table.Td className={classes.matric}>{s.matric_no}</Table.Td>
                      <Table.Td>{s.name}</Table.Td>
                      <Table.Td className={classes.scoreCell}>
                        <TextInput
                          type="text"
                          size="xs"
                          ff="var(--jp-font-mono)"
                          aria-label={`Course work for ${s.matric_no}`}
                          value={s.course_work}
                          onChange={(e) => handleScoreChange(s.registration_id, 'course_work', e.target.value)}
                          onBlur={() => flushSave(s.registration_id)}
                          classNames={{ input: `${classes.scoreInput} ${invalidScores[`${s.registration_id}:course_work`] ? classes.scoreInvalid : ''}` }}
                        />
                      </Table.Td>
                      <Table.Td className={classes.scoreCell}>
                        <TextInput
                          type="text"
                          size="xs"
                          ff="var(--jp-font-mono)"
                          aria-label={`Exam score for ${s.matric_no}`}
                          value={s.exam_score}
                          onChange={(e) => handleScoreChange(s.registration_id, 'exam_score', e.target.value)}
                          onBlur={() => flushSave(s.registration_id)}
                          classNames={{ input: `${classes.scoreInput} ${invalidScores[`${s.registration_id}:exam_score`] ? classes.scoreInvalid : ''}` }}
                        />
                      </Table.Td>
                      <Table.Td className={classes.total}>
                        {/* the raw cw+ex sum, exactly what the backend stores —
                            a -1/-2 shows in it by design (see hint) */}
                        {scoreValue(s.course_work) + scoreValue(s.exam_score)}
                      </Table.Td>
                      <Table.Td className={classes.center}>
                        <span className={`stamp ${gradeColor(calculatePreviewGrade(s.course_work, s.exam_score))}`}>
                          {calculatePreviewGrade(s.course_work, s.exam_score)}
                        </span>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </div>
          </div>
        </Reveal>
      )}

      {/* Change history — the audit trail */}
      {selectedCourse && (
        <Reveal>
          <div className={`doc-sheet ${classes.historySheet}`}>
            <button
              type="button"
              onClick={() => setShowChanges(!showChanges)}
              className={classes.historyToggle}
            >
              <span className={classes.historyTitle}>
                <History size={15} className={classes.historyIcon} />
                Change history
                {changes.length > 0 && (
                  <span className={`stamp ${classes.countStamp}`}>{changes.length}</span>
                )}
              </span>
              <span className={classes.historyShow}>{showChanges ? 'Hide' : 'Show'}</span>
            </button>
            {showChanges && (
              changes.length === 0 ? (
                <div className={classes.historyEmpty}>
                  No mark changes recorded for this course yet — edits made here appear with who made them and when.
                </div>
              ) : (
                <Table className={classes.changes} verticalSpacing="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>When</Table.Th>
                      <Table.Th>Student</Table.Th>
                      <Table.Th>Course</Table.Th>
                      <Table.Th>Old</Table.Th>
                      <Table.Th>New</Table.Th>
                      <Table.Th>Changed by</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {changes.map((c, i) => (
                      <Table.Tr key={i}>
                        <Table.Td className={classes.whenCell}>{new Date(c.changed_at).toLocaleString()}</Table.Td>
                        <Table.Td className={classes.changeStudent}><span className={classes.changeMatric}>{c.matric_no}</span>{c.name}</Table.Td>
                        <Table.Td className={classes.changeCourse}>{c.course}</Table.Td>
                        <Table.Td className={classes.changeOld}>{c.old[0]} / {c.old[1]}</Table.Td>
                        <Table.Td className={classes.changeNew}>{c.new[0]} / {c.new[1]}</Table.Td>
                        <Table.Td className={classes.changeBy}>{c.by === 'bulk-import' ? <span className={`stamp ${classes.gradeMuted}`}>bulk import</span> : c.by}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )
            )}
          </div>
        </Reveal>
      )}
    </div>
  );
}
