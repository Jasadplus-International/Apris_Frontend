import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Layers, BookOpen, Plus, UserCog, Trash2 } from 'lucide-react';
import { PageHeader, Button } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';

/**
 * Classes & Subjects — class arms, subject catalogue, class-arm subject
 * mapping, form teachers and per-subject teacher assignments.
 */
export default function ClassesPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [staff, setStaff] = useState([]);
  const [level, setLevel] = useState('JSS1');
  const [arm, setArm] = useState('');
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [targetSubject, setTargetSubject] = useState('');
  const [busy, setBusy] = useState('');
  const [banner, setBanner] = useState(null);

  const load = useCallback(async () => {
    const [cr, sr, tr] = await Promise.all([
      authFetch(`${API}/api/secondary/classes`),
      authFetch(`${API}/api/secondary/subjects`),
      authFetch(`${API}/api/secondary/staff`),
    ]);
    if (cr.ok) setClasses(await cr.json());
    if (sr.ok) setSubjects(await sr.json());
    if (tr.ok) setStaff(await tr.json());
  }, []);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (fn, okText) => {
    if (busy) return;
    setBusy(fn.name || 'busy');
    try {
      const d = await fn();
      if (d && !d.ok) setBanner({ kind: 'err', text: d.detail || 'Action failed.' });
      else if (okText) setBanner({ kind: 'ok', text: okText });
      load();
    } finally { setBusy(''); }
  };

  const addClass = (e) => {
    e.preventDefault();
    if (!arm.trim()) return;
    act(async () => {
      const r = await authFetch(`${API}/api/secondary/classes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_level: level, class_arm: arm.trim() }),
      });
      if (r.ok) { setArm(''); return { ok: true }; }
      const d = await r.json().catch(() => null);
      return { ok: false, detail: d?.detail || 'Could not create the class arm.' };
    }, `${level}${arm.trim()} created.`);
  };

  const addSubject = (e) => {
    e.preventDefault();
    if (subjName.trim().length < 2) return;
    act(async () => {
      const r = await authFetch(`${API}/api/secondary/subjects`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_name: subjName.trim(), subject_code: subjCode.trim() || undefined }),
      });
      if (r.ok) { setSubjName(''); setSubjCode(''); return { ok: true }; }
      const d = await r.json().catch(() => null);
      return { ok: false, detail: d?.detail || 'Could not create the subject.' };
    }, 'Subject added to the catalogue.');
  };

  const mapSubject = (e) => {
    e.preventDefault();
    if (!targetClass || !targetSubject) return;
    act(async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${targetClass}/subjects`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_id: targetSubject }),
      });
      if (r.ok) return { ok: true };
      const d = await r.json().catch(() => null);
      return { ok: false, detail: d?.detail || 'Could not map the subject.' };
    }, 'Subject mapped to the class arm.');
  };

  const setFormTeacher = (classId, teacherId) =>
    act(async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${classId}/form-teacher`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacher_id: teacherId }),
      });
      if (r.ok) return { ok: true };
      const d = await r.json().catch(() => null);
      return { ok: false, detail: d?.detail || 'Could not set the form teacher.' };
    }, 'Form teacher set.');

  const removeClass = (cls) => {
    if (!window.confirm(`Delete ${cls.display_name}? Class arms with students cannot be deleted.`)) return;
    act(async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${cls.id}`, { method: 'DELETE' });
      if (r.ok) return { ok: true };
      const d = await r.json().catch(() => null);
      return { ok: false, detail: d?.detail || 'Delete failed.' };
    }, `${cls.display_name} removed.`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Academics · Setup"
        title="Classes &amp; Subjects"
        subtitle="Class arms, the subject catalogue and the mapping between them — the structure every result is built on."
      />

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.text}
        </div>
      )}

      {/* class arms */}
      <div className="doc-sheet rounded-xl border border-line p-5 mb-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className="font-display text-[15.5px] font-semibold text-ink flex items-center gap-2">
            <Layers size={16} className="text-mute" /> Class arms ({classes.length})
          </h3>
          {isAdmin && (
            <form onSubmit={addClass} className="flex items-center gap-2">
              <select className="field w-[92px]" value={level} onChange={(e) => setLevel(e.target.value)}>
                {['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'].map((l) => <option key={l}>{l}</option>)}
              </select>
              <input className="field w-[80px]" placeholder="Arm" value={arm}
                onChange={(e) => setArm(e.target.value)} maxLength={6} />
              <Button type="submit" icon={Plus} disabled={busy === 'busy' || !arm.trim()}>Add</Button>
            </form>
          )}
        </div>
        {classes.length === 0 ? (
          <p className="text-[13px] text-mute mt-3">No class arms yet — e.g. JSS1 A, SS2 Science.</p>
        ) : (
          <div className="mt-4 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {classes.map((cls, i) => (
              <motion.div key={cls.id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(i * 0.03, 0.4) }}
                className="rounded-xl border border-line px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-ink">{cls.display_name}</div>
                  <div className="text-[11.5px] text-mute">{cls.students} students</div>
                </div>
                <div className="flex items-center gap-2">
                  {isAdmin ? (
                    <select className="field w-[120px] text-[12px] py-1.5"
                      value={cls.form_teacher || ''}
                      onChange={(e) => e.target.value && setFormTeacher(cls.id, e.target.value)}>
                      <option value="">Form teacher…</option>
                      {staff.map((p) => (
                        <option key={p.user_id} value={p.user_id}>{p.title || ''} {p.name}</option>
                      ))}
                    </select>
                  ) : cls.form_teacher_name && (
                    <span className="text-[11.5px] text-mute flex items-center gap-1">
                      <UserCog size={12} /> {cls.form_teacher_name}
                    </span>
                  )}
                  {isAdmin && (
                    <button onClick={() => removeClass(cls)} title="Delete class arm"
                      className="p-1.5 rounded-lg text-mute hover:text-[#c8282c] hover:bg-[#fdecec] transition-colors">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* subject catalogue */}
      <div className="doc-sheet rounded-xl border border-line p-5 mb-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className="font-display text-[15.5px] font-semibold text-ink flex items-center gap-2">
            <BookOpen size={16} className="text-mute" /> Subject catalogue ({subjects.length})
          </h3>
          {isAdmin && (
            <form onSubmit={addSubject} className="flex items-center gap-2">
              <input className="field w-[180px]" placeholder="Subject name" value={subjName}
                onChange={(e) => setSubjName(e.target.value)} />
              <input className="field w-[80px]" placeholder="Code" value={subjCode}
                onChange={(e) => setSubjCode(e.target.value)} maxLength={8} />
              <Button type="submit" icon={Plus}
                disabled={busy === 'busy' || subjName.trim().length < 2}>Add</Button>
            </form>
          )}
        </div>
        {subjects.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {subjects.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12.5px]">
                <span className="font-medium text-ink">{s.subject_name}</span>
                {s.subject_code && <span className="font-mono text-mute">{s.subject_code}</span>}
                {s.is_core && <span className="text-[9px] font-mono uppercase rounded-full px-1.5 py-0.5" style={{ background: '#fbeeee', color: RED }}>core</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* mapping */}
      {isAdmin && classes.length > 0 && subjects.length > 0 && (
        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-3">Map a subject to a class arm</h3>
          <form onSubmit={mapSubject} className="flex flex-wrap items-end gap-2.5">
            <select className="field w-[150px]" value={targetClass}
              onChange={(e) => setTargetClass(e.target.value)}>
              <option value="">Class arm…</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
            </select>
            <select className="field w-[190px]" value={targetSubject}
              onChange={(e) => setTargetSubject(e.target.value)}>
              <option value="">Subject…</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.subject_name}</option>)}
            </select>
            <Button type="submit" icon={Plus}
              disabled={busy === 'busy' || !targetClass || !targetSubject}>Map subject</Button>
          </form>
          <div className="mt-4 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          </div>
          <p className="text-[11.5px] text-mute mt-3">
            Mapped subjects appear on each class arm's entry grid and in teacher assignment.
          </p>
        </div>
      )}
    </div>
  );
}
