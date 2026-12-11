import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users2, Loader2, Pencil, Upload, ShieldCheck, Award, User, Trash2, UserPlus,
} from 'lucide-react';
import { PageHeader, Button, Modal, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const BLUE = '#2c5697';

const ROLE_LABELS = { SchoolAdmin: 'School Administrator', ExamOfficer: 'Exam Officer', Teacher: 'Teacher' };
const ROLE_COLORS = {
  SchoolAdmin: { bg: '#101e38', fg: '#ffffff' },
  ExamOfficer: { bg: '#8a2837', fg: '#ffffff' },
  Teacher: { bg: '#24467f', fg: '#ffffff' },
};
const STATUS_LABELS = {
  not_started: ['No marks yet', '#5b6a86'],
  draft: ['Draft', '#5b6a86'],
  submitted: ['Awaiting review', '#8a6a10'],
  under_review: ['Under review', '#8a6a10'],
  approved: ['Approved', '#17603c'],
  returned: ['Returned', '#a4241e'],
  published: ['Published', '#17603c'],
};

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('');
}

function Photo({ userId, hasPhoto, name, size = 44, tick = 0 }) {
  const [failed, setFailed] = useState(!hasPhoto);
  const [url, setUrl] = useState(null);
  useEffect(() => {
    setFailed(!hasPhoto);
    if (!hasPhoto) { setUrl(null); return; }
    let alive = true;
    authFetch(`${API}/api/secondary/staff/${userId}/photo?v=${tick}`, { cache: 'reload' })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (alive && b) setUrl(URL.createObjectURL(b)); else if (alive) setFailed(true); })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [userId, hasPhoto, tick]);
  return (
    <div className="rounded-xl overflow-hidden border border-line bg-[#eef2f8] grid place-items-center shrink-0"
      style={{ width: size, height: size }}>
      {!failed && url ? (
        <img src={url} alt={name} className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span className="font-display font-semibold text-mute" style={{ fontSize: size * 0.32 }}>{initials(name)}</span>
      )}
    </div>
  );
}

/**
 * Staff & Teachers — the school's staff records: who teaches and marks what,
 * form classes, and the reporting line. A school-portal directory page.
 */
export default function StaffPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [people, setPeople] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [banner, setBanner] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ role: 'Teacher', first_name: '', last_name: '',
    username: '', email: '', title: '', qualification: '' });
  const [addCreds, setAddCreds] = useState(null);
  const [addBusy, setAddBusy] = useState(false);
  const [photoTick, setPhotoTick] = useState(0);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/staff`);
      if (r.ok) setPeople(await r.json());
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitAddStaff = async (e) => {
    e.preventDefault();
    if (addBusy) return;
    setAddBusy(true); setErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/staff`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Could not create the account.' }); return; }
      setAddCreds({ username: d.username, password: d.password, role: d.role });
      setAddOpen(false);
      setBanner({ kind: 'ok', text: 'Staff account created - the password shows once.' });
      load();
    } finally { setAddBusy(false); }
  };

  const openProfile = async (user) => {
    setSelected(null);
    const r = await authFetch(`${API}/api/secondary/staff/${user.user_id}`);
    if (r.ok) setSelected(await r.json());
  };

  const openEdit = () => {
    setForm({
      title: selected.title || '', qualification: selected.qualification || '',
      phone: selected.phone || '', staff_since: selected.staff_since || '',
      notes: selected.notes || '', reports_to: selected.reports_to?.user_id || '',
    });
    setErr('');
    setEditOpen(true);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/staff/${selected.user_id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, reports_to: form.reports_to || null }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setErr(d?.detail || 'Saving failed.'); return; }
      setEditOpen(false);
      await openProfile(selected);
      load();
    } finally { setBusy(false); }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    const fd = new FormData();
    fd.append('file', file);
    await authFetch(`${API}/api/secondary/staff/${selected.user_id}/photo`, { method: 'PUT', body: fd });
    setPhotoTick((t) => t + 1);
    await openProfile(selected);
    setBanner({ kind: 'ok', text: 'Profile photo updated.' });
    load();
  };

  const removePhoto = async () => {
    await authFetch(`${API}/api/secondary/staff/${selected.user_id}/photo`, { method: 'DELETE' });
    setPhotoTick((t) => t + 1);
    await openProfile(selected);
    load();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Administration · Staff"
        title="Staff &amp; Teachers"
        subtitle="Who teaches and marks what, form classes, and the reporting line — the school's staff records."
      />

      {isAdmin && (
        <div className="flex justify-end mb-4">
          <Button icon={UserPlus} onClick={() => { setAddForm({ role: 'Teacher', first_name: '', last_name: '', username: '', email: '', title: '', qualification: '' }); setAddCreds(null); setAddOpen(true); }}>
            Add staff member
          </Button>
        </div>
      )}

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok' ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>{banner.text}</div>
      )}

      {loading ? <Spinner label="Loading staff records…" /> : people.length === 0 ? (
        <EmptyState icon={Users2} title="No staff accounts yet"
          hint="Staff accounts are issued by the school administrator." />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {people.map((p, i) => (
            <motion.button key={p.user_id}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(i * 0.05, 0.5) }}
              onClick={() => openProfile(p)}
              className="text-left doc-sheet rounded-xl border border-line p-5 hover:border-[#c8d0dd] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b3a6b]">
              <div className="flex items-start gap-4">
                <Photo userId={p.user_id} hasPhoto={p.has_photo} name={p.name} tick={photoTick} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[16px] font-semibold text-ink truncate">{p.title ? `${p.title} ` : ''}{p.name}</span>
                    {!p.is_active && <span className="text-[9.5px] font-mono uppercase rounded px-1.5 py-0.5 border border-line text-mute">inactive</span>}
                  </div>
                  <span className="inline-block mt-1.5 text-[10px] font-mono uppercase tracking-wide rounded-full px-2 py-0.5"
                    style={{ background: ROLE_COLORS[p.role]?.bg, color: ROLE_COLORS[p.role]?.fg }}>
                    {ROLE_LABELS[p.role] || p.role}
                  </span>
                  <div className="text-[12px] text-mute mt-2 font-mono">{p.username}</div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-[12px] text-mute">
                <span><b className="text-ink">{p.assignments}</b> subject{p.assignments === 1 ? '' : 's'} marking</span>
                <span><b className="text-ink">{p.form_classes}</b> form class{p.form_classes === 1 ? '' : 'es'}</span>
              </div>
              <div className="mt-3 text-[12px] text-mute flex items-center gap-1.5">
                <ShieldCheck size={12.5} className="shrink-0" />
                {p.reports_to ? <>reports to <b className="text-ink">{p.reports_to.name}</b></> : <>top of the reporting line</>}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {/* ---- profile panel ---- */}
      <Modal open={!!selected} onClose={() => setSelected(null)} wide
        title={selected ? `${selected.title ? selected.title + ' ' : ''}${selected.name}` : ''}>
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative">
                <Photo userId={selected.user_id} hasPhoto={selected.has_photo} name={selected.name} size={76} tick={photoTick} />
                {isAdmin && (
                  <>
                    <label className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full grid place-items-center text-white cursor-pointer shadow-lg hover:opacity-90"
                      style={{ background: BLUE }} title="Upload photo">
                      <Upload size={13} />
                      <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden onChange={uploadPhoto} />
                    </label>
                    {selected.has_photo && (
                      <button onClick={removePhoto} title="Remove photo"
                        className="absolute -bottom-2 -left-2 w-8 h-8 rounded-full grid place-items-center text-mute bg-white border border-line shadow hover:text-[#c8282c]">
                        <Trash2 size={13} />
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className="min-w-0">
                <span className="inline-block text-[10px] font-mono uppercase tracking-wide rounded-full px-2 py-0.5"
                  style={{ background: ROLE_COLORS[selected.role]?.bg, color: ROLE_COLORS[selected.role]?.fg }}>
                  {ROLE_LABELS[selected.role]}
                </span>
                <div className="font-mono text-[12.5px] text-mute mt-1.5">{selected.username}</div>
                {selected.email && <div className="text-[12.5px] text-mute">{selected.email}</div>}
              </div>
              {isAdmin && (
                <Button className="ml-auto" icon={Pencil} onClick={openEdit}>Edit record</Button>
              )}
            </div>

            {/* identity & qualification */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4 doc-sheet rounded-xl border border-line p-4">
              {[[selected.title || '—', 'Title'], [selected.qualification || '—', 'Qualification'],
                [selected.staff_since || '—', 'Staff since'], [selected.phone || '—', 'Phone']].map(([v, l]) => (
                <div key={l}>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-mute">{l}</div>
                  <div className="text-[13.5px] text-ink mt-1">{v}</div>
                </div>
              ))}
            </div>

            {/* reporting line */}
            <div className="doc-sheet rounded-xl border border-line p-4">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-mute mb-3">Reporting line</div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-white rounded-lg px-3 py-2"
                  style={{ background: ROLE_COLORS[selected.role]?.bg }}>
                  <User size={13} /> {selected.title ? selected.title + ' ' : ''}{selected.name}
                </span>
                {(selected.reports_chain || []).map((hop) => (
                  <span key={hop.user_id} className="contents">
                    <span className="text-mute mx-1">→</span>
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-ink rounded-lg px-3 py-2 border border-line">
                      {hop.name}<span className="text-[9.5px] font-mono uppercase text-mute">{ROLE_LABELS[hop.role]}</span>
                    </span>
                  </span>
                ))}
              </div>
              {!selected.reports_to && (
                <p className="text-[12px] text-mute mt-2">No reporting head set — this staff member answers to the school head directly.</p>
              )}
            </div>

            {/* subjects taught & marked */}
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-mute mb-2.5">
                Subjects teaching &amp; marking ({selected.assignments.length})
              </div>
              {selected.assignments.length === 0 ? (
                <p className="text-[13px] text-mute">No class subjects assigned yet.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {selected.assignments.map((a) => {
                    const batches = (selected.marking || []).filter((m) => m.class === a.class && m.subject === a.subject);
                    const live = batches[0];
                    const st = STATUS_LABELS[live?.status || 'not_started'] || ['—', '#5b6a86'];
                    return (
                      <div key={a.class_subject_id} className="rounded-xl border border-line px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium text-ink truncate">{a.subject}</div>
                          <div className="text-[11.5px] text-mute">{a.class} · {a.students} students</div>
                        </div>
                        <span className="text-[9.5px] font-mono uppercase tracking-wide rounded-full px-2 py-1 whitespace-nowrap border border-line"
                          style={{ background: '#fafbfd', color: st[1] }}>
                          {st[0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* form classes */}
            {selected.form_classes.length > 0 && (
              <div>
                <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-mute mb-2.5">Form classes</div>
                <div className="flex flex-wrap gap-2.5">
                  {selected.form_classes.map((f) => (
                    <span key={f.id} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[13px]">
                      <Award size={13} className="text-mute" /> {f.class} · {f.students} students
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* marking history */}
            {(selected.marking || []).length > 0 && (
              <div>
                <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-mute mb-2.5">Marking history</div>
                <div className="doc-sheet rounded-xl border border-line overflow-hidden overflow-x-auto">
                  <table className="w-full text-[12.5px]">
                    <thead>
                      <tr className="text-left text-[10px] font-mono uppercase tracking-wide text-mute border-b border-line bg-[#fafbfd]">
                        <th className="px-3 py-2">Session · Term</th><th className="px-3 py-2">Subject</th>
                        <th className="px-3 py-2">Class</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.marking.slice(0, 8).map((m, i) => (
                        <tr key={i} className="border-b border-line/60 last:border-0">
                          <td className="px-3 py-2 whitespace-nowrap">{m.session || '—'} · T{m.term ?? '—'}</td>
                          <td className="px-3 py-2">{m.subject}</td>
                          <td className="px-3 py-2">{m.class}</td>
                          <td className="px-3 py-2 text-mute">{(STATUS_LABELS[m.status] || [m.status])[0]}</td>
                          <td className="px-3 py-2 font-mono">{m.marks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ---- edit modal ---- */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit — ${selected?.name || ''}`}>
        <form onSubmit={saveEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[['Title (Mr., Mrs., Dr.)', 'title'], ['Phone', 'phone']].map(([l, k]) => (
              <div key={k}>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">{l}</label>
                <input className="field" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Qualification</label>
              <input className="field" placeholder="B.Ed, PGDE, NCE…" value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Staff since</label>
              <input type="date" className="field" value={form.staff_since}
                onChange={(e) => setForm({ ...form, staff_since: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Reports to</label>
            <select className="field w-full" value={form.reports_to} onChange={(e) => setForm({ ...form, reports_to: e.target.value })}>
              <option value="">Nobody (top of the line)</option>
              {(selected?.user_id ? people.filter((p) => p.user_id !== selected.user_id) : people).map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.title ? p.title + ' ' : ''}{p.name} ({ROLE_LABELS[p.role]})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Notes</label>
            <textarea rows={2} className="field" value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          {err && (
            <div className="text-[12.5px] rounded-lg px-3 py-2.5" style={{ background: '#fdecec', color: '#a4241e', border: '1px solid #f5c6c4' }}>{err}</div>
          )}
          <Button type="submit" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Pencil size={16} />} Save record</Button>
        </form>
      </Modal>

      {/* ---------- add staff modal ---------- */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add staff member">
        {addCreds ? (
          <div className="space-y-4">
            <div className="rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }}>
              Account created - the password is shown <b>now only</b>:
            </div>
            <div className="font-mono text-[13.5px] text-ink bg-white border border-line rounded-lg px-4 py-2.5">
              {addCreds.username} · {addCreds.password}
            </div>
            <p className="text-[12px] text-mute">They sign in on the ARPIS Secondary page with this username and password, then change their details from the profile.</p>
            <Button variant="ghost" onClick={() => { setAddOpen(false); setAddCreds(null); }}>Done</Button>
          </div>
        ) : (
          <form onSubmit={submitAddStaff} className="space-y-4">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Role</label>
              <select className="field w-full" value={addForm.role}
                onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}>
                <option value="Teacher">Teacher</option>
                <option value="ExamOfficer">Exam Officer</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">First name *</label>
                <input className="field" value={addForm.first_name}
                  onChange={(e) => setAddForm({ ...addForm, first_name: e.target.value })} />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">Last name *</label>
                <input className="field" value={addForm.last_name}
                  onChange={(e) => setAddForm({ ...addForm, last_name: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Username *</label>
              <div className="relative">
                <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input className="field icon" placeholder="e.g. mr_okafor" value={addForm.username}
                  onChange={(e) => setAddForm({ ...addForm, username: e.target.value.toLowerCase() })} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Email (optional)</label>
              <input className="field" value={addForm.email} autoComplete="email"
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">Title</label>
                <input className="field" placeholder="Mr., Mrs., Dr." value={addForm.title}
                  onChange={(e) => setAddForm({ ...addForm, title: e.target.value })} />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">Qualification</label>
                <input className="field" placeholder="B.Ed, NCE, PGDE" value={addForm.qualification}
                  onChange={(e) => setAddForm({ ...addForm, qualification: e.target.value })} />
              </div>
            </div>
            {err && (
              <div className="text-[12.5px] rounded-lg px-3 py-2.5" style={{ background: '#fdecec', color: '#a4241e', border: '1px solid #f5c6c4' }}>
                {err}
              </div>
            )}
            <Button type="submit" icon={UserPlus} disabled={addBusy || !addForm.first_name.trim() || !addForm.last_name.trim() || !addForm.username.trim()}>
              {addBusy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} Create account
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
