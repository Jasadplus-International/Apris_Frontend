import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Button as MButton, Group, Select, Table, Text, TextInput,
} from '@mantine/core';
import {
  IconCircleCheck as CheckCircle2, IconCircleX as XCircle, IconCalendarCheck as CalendarCheck,
  IconDownload as Download,
} from '@tabler/icons-react';
import { PageHeader, Button, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import { confirmLeaveUnsaved, useUnsavedChanges } from '../../lib/unsaved';
import styles from './AttendancePage.module.css';

/**
 * Daily attendance register — the form teacher marks one class for one
 * school day; report-card attendance totals come from this register.
 */
function localDay() {
  const d = new Date();
  // ISO toISOString() is UTC: between 00:00 and 01:00 in Nigeria it would
  // default to yesterday. Shift by the local offset first.
  const shifted = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 10);
}

export default function AttendancePage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [day, setDay] = useState(localDay);
  const [grid, setGrid] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  // true once the register has been changed and before it is saved — the page
  // and its selectors both warn before those marks are discarded
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);

  useEffect(() => {
    let alive = true;
    authFetch(`${API}/api/secondary/classes`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (alive) setClasses(d); })
      .catch(() => { alive && null; });
    return () => { alive = false; };
  }, []);

  const load = useCallback(async (cl = classId, d = day) => {
    if (!cl || !d) { setGrid(null); return; }
    setLoading(true);
    setDirty(false); // the grid is about to be replaced by the server copy
    try {
      const r = await authFetch(`${API}/api/secondary/attendance?class_id=${cl}&day=${d}`);
      if (r.ok) {
        const dta = await r.json();
        setGrid(dta);
        setStatuses(Object.fromEntries(dta.students.map((s) => [s.student_id, s.status])));
      } else setGrid(null);
    } finally { setLoading(false); }
  }, [classId, day]);

  useEffect(() => { load(); }, [load]);

  const canMark = isAdmin || myRole === 'Teacher';
  const attendanceClasses = myRole === 'Teacher'
    ? classes.filter((c) => c.is_form_teacher)
    : classes;
  const setAll = (status) => {
    if (!grid) return;
    setStatuses(Object.fromEntries(grid.students.map((s) => [s.student_id, status])));
    setDirty(true);
  };

  const mark = (sid, value) => {
    setStatuses((prev) => ({ ...prev, [sid]: value }));
    setDirty(true);
  };

  // Class arm and date both swap the register under the marker's feet.
  const changeSelection = (apply) => {
    if (confirmLeaveUnsaved()) apply();
  };

  const save = async () => {
    if (!grid || busy) return;
    const unmarked = grid.students.filter((s) => !statuses[s.student_id]).length;
    if (unmarked && !window.confirm(
      `${unmarked} student${unmarked === 1 ? ' is' : 's are'} not marked. Save anyway? Unmarked students are left out of the register for this day.`)) return;
    setBusy(true); setBanner(null);
    try {
      const marks = grid.students
        .map((s) => ({ student_id: s.student_id, status: statuses[s.student_id] || "" }));
      const r = await authFetch(`${API}/api/secondary/attendance`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: classId, day, marks }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Saving failed.' });
      else setBanner({ kind: 'ok', text: `Register saved for ${day} - ${d.saved} students.` });
      load();
    } finally { setBusy(false); }
  };

  const exportDay = async () => {
    if (!classId || !day) return;
    try {
      const r = await authFetch(
        `${API}/api/secondary/exports/attendance.csv?day=${encodeURIComponent(day)}&class_id=${encodeURIComponent(classId)}`);
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'The register could not be exported.' });
        return;
      }
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url; a.download = `attendance-${day}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setBanner({ kind: 'ok', text: 'Attendance exported for Excel.' });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    }
  };

  const Btn = ({ sid, value, icon: Icon, color, label }) => {
    const active = statuses[sid] === value;
    return (
      <MButton
        size="compact-sm"
        radius="md"
        variant={active ? 'filled' : 'default'}
        color={active ? color : 'gray'}
        className={`${styles.markBtn} ${active ? styles.markBtnActive : ''}`}
        leftSection={<Icon size={12} />}
        onClick={() => mark(sid, value)}
      >
        {label}
      </MButton>
    );
  };

  const presentCount = Object.values(statuses).filter((v) => v === 'present').length;
  const absentCount = Object.values(statuses).filter((v) => v === 'absent').length;
  const today = localDay();

  return (
    <div>
      <PageHeader
        eyebrow="Records · Attendance"
        title="Attendance Register"
        subtitle="Mark one class for one school day. The report card pulls its present/absent totals from this register."
      />

      <div className={styles.filters}>
        <Select
          value={classId}
          onChange={(value) => changeSelection(() => setClassId(value || ''))}
          placeholder="Class arm…"
          data={[
            { value: '', label: 'Class arm…' },
            ...attendanceClasses.map((c) => ({ value: String(c.id), label: `${c.display_name} · ${c.students} students` })),
          ]}
          aria-label="Class arm"
          allowDeselect={false}
        />
        <TextInput
          type="date"
          value={day}
          max={today}
          onChange={(e) => { const next = e.target.value; changeSelection(() => setDay(next)); }}
          aria-label="School day"
        />
      </div>

      {banner && (
        <Alert
          mb="md"
          radius="md"
          variant="light"
          color={banner.kind === 'ok' ? 'green' : 'red'}
          withCloseButton={false}
          className={styles.banner}
        >
          {banner.text}
        </Alert>
      )}

      {!classId ? (
        <EmptyState icon={CalendarCheck} title="Choose a class arm and date" hint="The register opens with two selects." />
      ) : loading ? <Spinner label="Loading the register…" />
      : !grid || grid.students.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No students to mark" hint="Enrol students first - the register follows the registry." />
      ) : (
        <>
          <div className={styles.actionsBar}>
            <span className={styles.markAllLabel}>Mark all:</span>
            <button type="button" onClick={() => setAll('present')} className={styles.markAllBtn}>Present</button>
            <button type="button" onClick={() => setAll('absent')} className={styles.markAllBtn}>Absent</button>
            <Text className={styles.tally} ml="auto">
              {presentCount} present · {absentCount} absent
            </Text>
            <Button variant="ghost" icon={Download} onClick={exportDay}>
              Export day
            </Button>
            {canMark && (
              <Button onClick={save} disabled={busy} loading={busy} icon={CalendarCheck}>
                Save register
              </Button>
            )}
          </div>
          <div className={styles.sheet}>
            <Table.ScrollContainer minWidth={520}>
              <Table verticalSpacing="xs" horizontalSpacing="md">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th className={styles.nowrap}>Admission №</Table.Th>
                    <Table.Th>Student</Table.Th>
                    <Table.Th className={styles.center}>Status</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {grid.students.map((s) => (
                    <Table.Tr
                      key={s.student_id}
                      className={statuses[s.student_id] === 'absent' ? styles.absentRow : undefined}
                    >
                      <Table.Td className={styles.mono}>{s.admission_number}</Table.Td>
                      <Table.Td className={styles.name}>{s.name}</Table.Td>
                      <Table.Td className={styles.center}>
                        {canMark ? (
                          <Group gap={6} justify="center" wrap="nowrap">
                            <Btn sid={s.student_id} value="present" icon={CheckCircle2} color="green" label="Present" />
                            <Btn sid={s.student_id} value="absent" icon={XCircle} color="red" label="Absent" />
                          </Group>
                        ) : (
                          <span className={`${styles.statusText} ${statuses[s.student_id] === 'absent' ? styles.statusAbsent : ''}`}>
                            {statuses[s.student_id] || '—'}
                          </span>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </div>
        </>
      )}
    </div>
  );
}
