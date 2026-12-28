import { useState, useEffect } from 'react';
import {
  Alert, Checkbox, Paper, Select, SimpleGrid, Table, TextInput,
} from '@mantine/core';
import {
  IconUserPlus as UserPlus, IconCircleCheck as CheckCircle2, IconSearch,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import classes from './CourseRegistration.module.css';

const STUDENTS_PAGE = 500; // rows per /api/students page

/**
 * Course Registration — the legacy "bulk register a level for a session" screen.
 * Posts to POST /api/academic/bulk-register, which enforces the legacy
 * already-passed guard (a course cannot be re-registered after a >= 40 score).
 */
export default function CourseRegistration() {
  const [departments, setDepartments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [levels, setLevels] = useState([]);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentTotal, setStudentTotal] = useState(0);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const [deptId, setDeptId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [level, setLevel] = useState('');
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [registering, setRegistering] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [d, s, l] = await Promise.all([
          authFetch(`${API}/api/departments`).then(r => (r.ok ? r.json() : [])),
          authFetch(`${API}/api/results/sessions`).then(r => (r.ok ? r.json() : [])),
          authFetch(`${API}/api/levels`).then(r => (r.ok ? r.json() : [])),
        ]);
        setDepartments(Array.isArray(d) ? d : []);
        setSessions(Array.isArray(s) ? s : []);
        setLevels(Array.isArray(l) ? l : []);
      } catch { setError('Could not load configuration. Check your connection and try again.'); }
    })();
  }, []);

  useEffect(() => {
    if (!deptId || !sessionId || !level) return;
    (async () => {
      try {
        const params = new URLSearchParams({ department_id: deptId, session_id: sessionId, level });
        const data = await (await authFetch(`${API}/api/results/courses-by-criteria?${params.toString()}`)).json();
        setCourses(Array.isArray(data) ? data : []);
      } catch { setCourses([]); }
    })();
  }, [deptId, sessionId, level]);

  useEffect(() => {
    if (!deptId || !level) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams({
          department_id: deptId, level, limit: String(STUDENTS_PAGE), offset: '0',
        });
        const response = await authFetch(`${API}/api/students?${params.toString()}`);
        if (cancelled) return;
        if (!response.ok) throw new Error('Students request failed');
        const data = await response.json();
        if (cancelled) return;
        // the registry endpoint pages its results: { students, total, offset, limit }
        const rows = Array.isArray(data?.students) ? data.students : [];
        setStudents(rows);
        setStudentTotal(typeof data?.total === 'number' ? data.total : rows.length);
      } catch {
        if (!cancelled) setStudents([]);
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    })();
    return () => { cancelled = true; };
  }, [deptId, level]);

  // changing the level or department invalidates the loaded page and any ticks
  const changeDept = (value) => {
    setDeptId(value || '');
    setStudents([]);
    setStudentTotal(0);
    setSelectedStudents([]);
    setStudentQuery('');
    setLoadingStudents(Boolean(value && level));
  };
  const changeLevel = (value) => {
    setLevel(value || '');
    setStudents([]);
    setStudentTotal(0);
    setSelectedStudents([]);
    setStudentQuery('');
    setLoadingStudents(Boolean(value && deptId));
  };

  const loadMoreStudents = async () => {
    setLoadingStudents(true);
    try {
      const params = new URLSearchParams({
        department_id: deptId, level, limit: String(STUDENTS_PAGE), offset: String(students.length),
      });
      const response = await authFetch(`${API}/api/students?${params.toString()}`);
      if (!response.ok) throw new Error('Students request failed');
      const data = await response.json();
      const rows = Array.isArray(data?.students) ? data.students : [];
      setStudents((prev) => [...prev, ...rows]);
      setStudentTotal((prev) => (typeof data?.total === 'number' ? data.total : prev + rows.length));
    } catch {
      setError('Could not load more students.');
    } finally {
      setLoadingStudents(false);
    }
  };

  const filteredStudents = students.filter(s =>
    !studentQuery || `${s.matric_no} ${s.surname} ${s.first_name}`.toLowerCase().includes(studentQuery.toLowerCase()));

  // selectedStudents is the single source of truth — the header checkbox and the
  // Select/Clear all button both operate on the visible (filtered) rows
  const allVisibleSelected = filteredStudents.length > 0 &&
    filteredStudents.every(s => selectedStudents.includes(s.id));
  const setSelectedAll = (on) =>
    setSelectedStudents(prev => on
      ? Array.from(new Set([...prev, ...filteredStudents.map(s => s.id)]))
      : prev.filter(id => !filteredStudents.some(s => s.id === id)));

  const toggleCourse = (id) =>
    setSelectedCourses(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const toggleStudent = (id) =>
    setSelectedStudents(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const handleRegister = async () => {
    if (!sessionId || !selectedCourses.length || !selectedStudents.length) {
      setError('Select a session, at least one course and at least one student.');
      return;
    }
    setRegistering(true); setError(null); setResult(null);
    try {
      const response = await authFetch(`${API}/api/academic/bulk-register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_ids: selectedStudents,
          course_ids: selectedCourses,
          session_id: sessionId,
        }),
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err?.detail || 'Registration failed');
      }
      const data = await response.json();
      setResult(data);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Capture"
        title="Course Registration"
        subtitle="Register a level for a session — courses already passed with a ≥ 40 score are blocked from re-registration."
      />

      {error && (
        <Alert
          color="red"
          variant="light"
          radius="md"
          mb="md"
          icon={<span className={classes.stamp}>!</span>}
          className={classes.alertText}
        >
          {error}
        </Alert>
      )}

      {result && (
        <div className={classes.resultPanel}>
          <CheckCircle2 size={18} className={classes.resultIcon} />
          <div className={classes.resultBody}>
            <div className={classes.resultTitle}>Registration complete</div>
            <div className={classes.resultMeta}>{result.registered} registered · {result.skipped_passed} skipped (already passed){result.errors?.length ? ` · ${result.errors.length} errors` : ''}.</div>
            {result.errors?.length > 0 && (
              <div className={classes.errorsList}>
                {result.errors.map((e, i) => (
                  <div key={i} className={classes.errorLine}>{e}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Reveal>
        <Paper withBorder radius="lg" p="lg" mb="md">
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
            <Select
              label="Department"
              placeholder="Select department…"
              value={deptId || null}
              onChange={changeDept}
              data={departments.map(d => ({ value: String(d.id), label: d.name }))}
              allowDeselect={false}
            />
            <Select
              label="Session"
              placeholder="Select session…"
              value={sessionId || null}
              onChange={(value) => setSessionId(value || '')}
              data={sessions.map(s => ({ value: String(s.id), label: s.name }))}
              allowDeselect={false}
            />
            <Select
              label="Level"
              placeholder="Select level…"
              value={level || null}
              onChange={changeLevel}
              data={levels.map(l => ({ value: String(l), label: String(l) }))}
              allowDeselect={false}
            />
          </SimpleGrid>
        </Paper>
      </Reveal>

      <Reveal delay={0.08}>
        <Paper withBorder radius="lg" p="lg" mb="md">
          <div className={classes.panelHead}>
            <h3 className={classes.panelTitle}>Courses for this registration</h3>
            <div className={classes.count}>{selectedCourses.length} selected</div>
          </div>
          <div className={classes.coursesGrid}>
            {courses.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCourse(c.id)}
                aria-pressed={selectedCourses.includes(c.id)}
                className={`${classes.courseBtn} ${selectedCourses.includes(c.id) ? classes.courseBtnActive : ''}`}
              >
                <div className={`${classes.courseCode} ${selectedCourses.includes(c.id) ? classes.courseCodeActive : ''}`}>{c.code}</div>
                <div className={classes.courseDesc}>{c.description}</div>
              </button>
            ))}
            {courses.length === 0 && (
              <div className={classes.coursesEmpty}>
                Choose department, session and level — registered courses will appear here.
              </div>
            )}
          </div>
        </Paper>
      </Reveal>

      <Reveal delay={0.14}>
        <Paper withBorder radius="lg" className={classes.studentsPanel}>
          <div className={classes.studentsHead}>
            <h3 className={classes.panelTitle}>Students at this level</h3>
            <div className={classes.studentsHeadActions}>
              {studentTotal > 0 && (
                <span className={classes.count}>
                  {students.length.toLocaleString()} of {studentTotal.toLocaleString()} loaded
                </span>
              )}
              <TextInput
                className={classes.studentSearch}
                placeholder="Search students…"
                leftSection={<IconSearch size={14} />}
                value={studentQuery}
                onChange={(e) => setStudentQuery(e?.target?.value ?? e)}
                aria-label="Search students"
              />
              <button
                type="button"
                className={classes.selectAll}
                onClick={() => setSelectedAll(!allVisibleSelected)}
              >
                {allVisibleSelected ? 'Clear all' : 'Select all'}
              </button>
            </div>
          </div>
          {filteredStudents.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title={loadingStudents ? 'Loading students…' : (studentQuery ? 'No matching students' : 'No students')}
              hint={loadingStudents
                ? 'Fetching this department and level from the registry.'
                : (studentQuery ? 'No loaded student matches that search.' : 'Pick a department and level with enrolled students.')}
            />
          ) : (
            <>
              <div className={classes.tableScroll}>
                <Table verticalSpacing="sm" horizontalSpacing="md">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th className={classes.checkCol}>
                        <Checkbox
                          color="seal"
                          aria-label="Select all visible students"
                          checked={allVisibleSelected}
                          onChange={(e) => setSelectedAll(e.currentTarget.checked)}
                        />
                      </Table.Th>
                      <Table.Th>Matric No</Table.Th>
                      <Table.Th>Name</Table.Th>
                      <Table.Th>Level</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {filteredStudents.map(s => {
                      const checked = selectedStudents.includes(s.id);
                      return (
                        <Table.Tr key={s.id}>
                          <Table.Td>
                            <Checkbox
                              color="seal"
                              aria-label={`Select ${s.matric_no}`}
                              checked={checked}
                              onChange={() => toggleStudent(s.id)}
                            />
                          </Table.Td>
                          <Table.Td><span className={classes.matric}>{s.matric_no}</span></Table.Td>
                          <Table.Td><span className={classes.studentName}>{`${s.surname} ${s.first_name}`.trim()}</span></Table.Td>
                          <Table.Td><span className={classes.level}>{s.level}</span></Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>
              </div>
              {students.length < studentTotal && (
                <div className={classes.loadMoreRow}>
                  <Button variant="ghost" onClick={loadMoreStudents} loading={loadingStudents}>
                    Load more ({students.length.toLocaleString()} of {studentTotal.toLocaleString()})
                  </Button>
                </div>
              )}
            </>
          )}
        </Paper>
      </Reveal>

      <div className={classes.stickyBar}>
        <div className={classes.stickyInner}>
          <div className={classes.stickySummary}>
            <span className={classes.mutedOnDark}>{selectedStudents.length} students ×</span>{' '}
            <span className={classes.mutedOnDark}>{selectedCourses.length} courses</span>
            <span className={classes.sessionTag}>session {sessions.find(s => s.id === sessionId)?.name || '—'}</span>
          </div>
          <Button onClick={handleRegister} icon={UserPlus} disabled={registering}>
            {registering ? 'Registering…' : 'Execute registration'}
          </Button>
        </div>
      </div>
    </div>
  );
}
