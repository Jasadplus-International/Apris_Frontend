import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, Loader2, CalendarCheck } from 'lucide-react';
import { PageHeader, Button, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';
const GREEN = '#17603c';

/**
 * Daily attendance register — the form teacher marks one class for one
 * school day; report-card attendance totals come from this register.
 */
export default function AttendancePage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [grid, setGrid] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [isFormTeacher] = useState(true);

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
    try {
      const r = await authFetch(`${API}/api/secondary/attendance?class_id=${cl}&day=${d}`);
      if (r.ok) {
        const dta = await r.json();
        setGrid(dta);
        setStatuses(Object.fromEntries(dta.students.map((s) => [s.student_id, s.status])));
      } else setGrid(null);
    } finally { setLoading(false); }
  }, [classId, day]);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const canMark = isAdmin || isFormTeacher;
  const setAll = (status) => {
    if (!grid) return;
    setStatuses(Object.fromEntries(grid.students.map((s) => [s.student_id, status])));
  };

  const save = async () => {
    if (!grid || busy) return;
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

  const Btn = ({ sid, value, icon: Icon, color, label }) => (
    <button onClick={() => setStatuses((p) => ({ ...p, [sid]: value }))}
      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold border transition-colors ${
        statuses[sid] === value ? 'text-white' : 'bg-white text-mute border-line hover:text-ink'}`}
      style={statuses[sid] === value ? { background: color, borderColor: color } : null}>
      <Icon size={12} /> {label}
    </button>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Records · Attendance"
        title="Attendance Register"
        subtitle="Mark one class for one school day. The report card pulls its present/absent totals from this register."
      />

      <div className="grid sm:grid-cols-2 gap-2.5 mb-5 max-w-2xl">
        <select className="field" value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">Class arm…</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name} · {c.students} students</option>)}
        </select>
        <input type="date" className="field" value={day} max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setDay(e.target.value)} />
      </div>

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: GREEN }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.text}
        </div>
      )}

      {!classId ? (
        <EmptyState icon={CalendarCheck} title="Choose a class arm and date" hint="The register opens with two selects." />
      ) : loading ? <Spinner label="Loading the register…" />
      : !grid || grid.students.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No students to mark" hint="Enrol students first - the register follows the registry." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className="text-[12px] font-semibold text-mute">Mark all:</span>
            <button onClick={() => setAll('present')} className="text-[12px] font-semibold text-mute hover:text-ink">Present</button>
            <button onClick={() => setAll('absent')} className="text-[12px] font-semibold text-mute hover:text-ink">Absent</button>
            <span className="text-[12px] text-mute ml-auto">
              {Object.values(statuses).filter((v) => v === 'present').length} present · {Object.values(statuses).filter((v) => v === 'absent').length} absent
            </span>
            {canMark && (
              <Button onClick={save} disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <CalendarCheck size={16} />} Save register
              </Button>
            )}
          </div>
          <div className="doc-sheet rounded-xl border border-line overflow-hidden overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[10.5px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-[#fafbfd]">
                  <th className="px-4 py-3 whitespace-nowrap">Admission №</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {grid.students.map((s, i) => (
                  <motion.tr key={s.student_id}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: Math.min(i * 0.02, 0.4) }}
                    className={`border-b border-line/70 last:border-0 ${(statuses[s.student_id] === 'absent') ? 'bg-[#fdf3f3]' : ''}`}>
                    <td className="px-4 py-2.5 font-mono text-[12px] whitespace-nowrap">{s.admission_number}</td>
                    <td className="px-4 py-2.5 font-medium text-ink">{s.name}</td>
                    <td className="px-4 py-2 text-center whitespace-nowrap">
                      {canMark ? (
                        <span className="inline-flex gap-1.5">
                          <Btn sid={s.student_id} value="present" icon={CheckCircle2} color={GREEN} label="Present" />
                          <Btn sid={s.student_id} value="absent" icon={XCircle} color={RED} label="Absent" />
                        </span>
                      ) : (
                        <span className={`text-[12px] font-semibold ${statuses[s.student_id] === 'absent' ? 'text-[#a4241e]' : ''}`}>
                          {statuses[s.student_id] || '—'}
                        </span>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
