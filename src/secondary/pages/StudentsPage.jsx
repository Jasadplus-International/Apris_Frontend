import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, UserPlus, Upload, Download, Search, Pencil, ArrowLeftRight, Trash2, Loader2, Info, Plus, UserCog,
} from 'lucide-react';
import { PageHeader, Button, Modal, EmptyState, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';

function useFetch() {
  const [loading, setLoading] = useState(true);
  const guard = useRef(0);
  const run = useCallback(async (fn) => {
    const ticket = ++guard.current;
    setLoading(true);
    try {
      return await fn();
    } finally {
      if (ticket === guard.current) setLoading(false);
    }
  }, []);
  return { loading, run };
}

const emptyForm = {
  first_name: '', middle_name: '', last_name: '', gender: '', date_of_birth: '',
  class_id: '', guardian_name: '', guardian_phone: '', guardian_email: '',
};

/**
 * Student Registry — records, admission numbers and class enrollments.
 * SchoolAdmin edits; Teachers and Exam Officers read.
 */
export default function StudentsPage({ myRole, openProfile }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [classes, setClasses] = useState([]);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const { loading, run } = useFetch();
  const [banner, setBanner] = useState(null); // {kind:'ok'|'err', text}

  // modals
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErr, setFormErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [portal, setPortal] = useState(null);      // student row in the portal modal
  const [portalCreds, setPortalCreds] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async (q = debounced, cls = classFilter) => {
    await run(async () => {
      const params = new URLSearchParams({ limit: '200' });
      if (q.trim()) params.set('query', q.trim());
      if (cls) params.set('class_id', cls);
      const [sr, cr] = await Promise.all([
        authFetch(`${API}/api/secondary/students?${params}`),
        authFetch(`${API}/api/secondary/classes`),
      ]);
      if (sr.ok) { const d = await sr.json(); setRows(d.students || []); setTotal(d.total || 0); }
      if (cr.ok) setClasses(await cr.json());
    });
  }, [debounced, classFilter, run]);

  useEffect(() => { load(); }, [load]);

  const downloadTemplate = async () => {
    const r = await authFetch(`${API}/api/secondary/students/template.csv`);
    if (!r.ok) return;
    const text = await r.text();
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'students_import_template.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const openEdit = (row) => {
    setForm({
      first_name: row.first_name, middle_name: row.middle_name || '', last_name: row.last_name,
      gender: row.gender || '', date_of_birth: row.date_of_birth || '',
      class_id: row.class_id, guardian_name: row.guardian_name || '',
      guardian_phone: row.guardian_phone || '', guardian_email: row.guardian_email || '',
    });
    setFormErr('');
    setEditing(row);
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setFormErr('');
    try {
      const payload = {
        first_name: form.first_name.trim(), middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(), gender: form.gender,
        date_of_birth: form.date_of_birth || null,
        guardian_name: form.guardian_name.trim(), guardian_phone: form.guardian_phone.trim(),
        guardian_email: form.guardian_email.trim(),
      };
      const r = editing
        ? await authFetch(`${API}/api/secondary/students/${editing.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        : await authFetch(`${API}/api/secondary/students`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, class_id: form.class_id }) });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setFormErr(data?.detail || 'The student could not be saved.'); return; }
      setAddOpen(false); setEditing(null);
      setBanner(editing
        ? { kind: 'ok', text: `${payload.first_name} ${payload.last_name} updated.` }
        : { kind: 'ok', text: `${payload.first_name} ${payload.last_name} admitted as ${data.admission_number}.` });
      load();
    } catch {
      setFormErr('Could not reach the server.');
    } finally { setBusy(false); }
  };

  const submitImport = async (e) => {
    e.preventDefault();
    const file = e.target.file.files[0];
    if (!file || busy) return;
    setBusy(true); setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await authFetch(`${API}/api/secondary/students/bulk-import`, { method: 'POST', body: fd });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setImportResult({ failed: 1, created: 0, errors: [{ row: 0, error: data?.detail || 'Import failed.' }] }); return; }
      setImportResult(data);
      load(query, classFilter);
    } catch {
      setImportResult({ failed: 1, created: 0, errors: [{ row: 0, error: 'Could not reach the server.' }] });
    } finally { setBusy(false); }
  };

  const submitMove = async (e) => {
    e.preventDefault();
    if (!moving || busy) return;
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/${moving.id}/move`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: moving.newClass }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: data?.detail || 'The move failed.' }); return; }
      setBanner({ kind: 'ok', text: `${moving.name} moved to ${classes.find((c) => c.id === moving.newClass)?.display_name || 'the new class'}.` });
      setMoving(null);
      load();
    } finally { setBusy(false); }
  };

  const portalAction = async (student, action) => {
    if (!student || busy) return;
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/${student.id}/portal`, {
        method: action === 'disable' ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: action === 'disable' ? undefined : JSON.stringify(action === 'reset' ? { reset: true } : {}),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'The portal action failed.' }); return; }
      if (action === 'disable') {
        setBanner({ kind: 'ok', text: `${student.name}'s portal account was disabled.` });
        setPortal(null);
      } else {
        setPortalCreds({ username: d.username, password: d.password });
      }
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const removeStudent = async (row) => {
    if (!window.confirm(`Delete ${row.name} (${row.admission_number})? Students with scores cannot be deleted.`)) return;
    const r = await authFetch(`${API}/api/secondary/students/${row.id}`, { method: 'DELETE' });
    const data = await r.json().catch(() => null);
    if (!r.ok) setBanner({ kind: 'err', text: data?.detail || 'Delete failed.' });
    else setBanner({ kind: 'ok', text: `${row.name} removed.` });
    load();
  };


  return (
    <div>
      <PageHeader
        eyebrow="Records · Registry"
        title="Student Registry"
        subtitle={`Every ${total ? `one of your ${total} enrolled` : 'enrolled'} student, with admission numbers and class arms.`}
        actions={isAdmin && (
          <>
            <Button variant="ghost" icon={Download} onClick={downloadTemplate}>Import template</Button>
            <Button variant="ghost" icon={Upload} onClick={() => { setImportResult(null); setImportOpen(true); }}>Import CSV</Button>
            <Button icon={UserPlus} onClick={() => { setForm({ ...emptyForm, class_id: classes[0]?.id || '' }); setFormErr(''); setAddOpen(true); }}>Add student</Button>
          </>
        )}
      />

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px] flex items-start gap-2"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          <Info size={14} className="mt-0.5 shrink-0" />
          <span className="flex-1">{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-[12px] underline shrink-0 opacity-70 hover:opacity-100">dismiss</button>
        </div>
      )}

      {/* filters */}
      <div className="flex flex-wrap gap-2.5 mb-5">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input
            className="field icon"
            placeholder="Search by admission number or name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="field w-44" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="">All class arms</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name} · {c.students} students</option>)}
        </select>
      </div>

      {loading ? <Spinner label="Loading students…" /> : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={debounced || classFilter ? 'No students match' : 'No students yet'}
          hint={isAdmin
            ? 'Add students one by one, or import the whole class from a CSV file.'
            : 'Ask your school administrator to enrol students.'}
          action={isAdmin && !debounced && !classFilter && (
            <span className="flex items-center justify-center gap-2.5">
              <Button icon={UserPlus} onClick={() => { setForm({ ...emptyForm, class_id: classes[0]?.id || '' }); setAddOpen(true); }}>Add student</Button>
              <Button variant="ghost" icon={Upload} onClick={() => setImportOpen(true)}>Import CSV</Button>
            </span>
          )}
        />
      ) : (
        <div className="doc-sheet rounded-xl border border-line overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-[#fafbfd]">
                  <th className="px-4 py-3 whitespace-nowrap">Admission №</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3 whitespace-nowrap">Class arm</th>
                  <th className="px-4 py-3 whitespace-nowrap">Gender</th>
                  <th className="px-4 py-3 whitespace-nowrap">Born</th>
                  <th className="px-4 py-3">Guardian</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <motion.tr
                    key={s.id}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(i * 0.02, 0.4) }}
                    className="border-b border-line/70 last:border-0 hover:bg-[#f7f9fc] transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-[12.5px] text-ink whitespace-nowrap">{s.admission_number}</td>
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">
                      <button onClick={() => openProfile?.(s.id)}
                        title="Open profile"
                        className="text-ink hover:underline decoration-2"
                        style={{ textDecorationColor: '#c8282c' }}>
                        {s.name}
                      </button>
                      {s.status !== 'active' && (
                        <span className="ml-2 text-[10px] font-mono uppercase tracking-wide text-mute border border-line rounded px-1.5 py-0.5">{s.status}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{s.class}</td>
                    <td className="px-4 py-3 whitespace-nowrap capitalize">{s.gender || '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">{s.date_of_birth || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="truncate max-w-[180px]">{s.guardian_name || '—'}</div>
                      {s.guardian_phone && <div className="text-[11.5px] text-mute">{s.guardian_phone}</div>}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button onClick={() => openEdit(s)} title="Edit details"
                          className="p-1.5 rounded-lg text-mute hover:text-ink hover:bg-paper transition-colors"><Pencil size={14} /></button>
                        <button onClick={() => setMoving({ ...s, newClass: s.class_id })} title="Move class arm"
                          className="p-1.5 rounded-lg text-mute hover:text-ink hover:bg-paper transition-colors ml-1"><ArrowLeftRight size={14} /></button>
                        <button onClick={() => { setPortal(s); setPortalCreds(null); }} title="Student portal login"
                          className="p-1.5 rounded-lg text-mute hover:text-ink hover:bg-paper transition-colors ml-1"><UserCog size={14} /></button>
                        <button onClick={() => removeStudent(s)} title="Delete"
                          className="p-1.5 rounded-lg text-mute hover:text-[#c8282c] hover:bg-[#fdecec] transition-colors ml-1"><Trash2 size={14} /></button>
                      </td>
                    )}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 text-[11.5px] text-mute border-t border-line bg-[#fafbfd]">
            Showing {rows.length} of {total} enrolled students
          </div>
        </div>
      )}

      {/* ---------- add / edit modal ---------- */}
      <Modal open={addOpen || !!editing} onClose={() => { setAddOpen(false); setEditing(null); }}
        title={editing ? `Edit ${editing.name}` : 'Add student'}>
        <form onSubmit={submitForm} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">First name *</label>
              <input autoFocus className="field" value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Middle name</label>
              <input className="field" value={form.middle_name}
                onChange={(e) => setForm({ ...form, middle_name: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Last name *</label>
              <input className="field" value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Gender</label>
              <select className="field" value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Not set</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Date of birth</label>
              <input type="date" className="field" value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
            </div>
            {!editing && (
              <div>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">Joins class arm *</label>
                <select className="field" value={form.class_id}
                  onChange={(e) => setForm({ ...form, class_id: e.target.value })}>
                  <option value="">Choose…</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="border-t border-line pt-4 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-mute">Guardian</div>
            <div className="grid grid-cols-2 gap-3">
              <input className="field" placeholder="Guardian name" value={form.guardian_name}
                onChange={(e) => setForm({ ...form, guardian_name: e.target.value })} />
              <input className="field" placeholder="Phone" value={form.guardian_phone}
                onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })} />
            </div>
            <input className="field" placeholder="Guardian email (optional)" value={form.guardian_email}
              onChange={(e) => setForm({ ...form, guardian_email: e.target.value })} />
          </div>
          {!editing && (
            <p className="text-[11.5px] text-mute leading-relaxed">
              The admission number is generated automatically — leave it to the system, or
              import a CSV when the school already numbers its students.
            </p>
          )}
          {formErr && (
            <div className="text-[12.5px] rounded-lg px-3 py-2.5" style={{ background: '#fdecec', color: '#a4241e', border: '1px solid #f5c6c4' }}>
              {formErr}
            </div>
          )}
          <Button type="submit" disabled={busy || !form.first_name.trim() || !form.last_name.trim() || (!editing && !form.class_id)}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            {editing ? 'Save changes' : 'Admit student'}
          </Button>
        </form>
      </Modal>

      {/* ---------- student portal modal ---------- */}
      <Modal open={!!portal} onClose={() => { setPortal(null); setPortalCreds(null); }}
        title={`Student portal — ${portal?.name || ''}`}>
        {portalCreds ? (
          <div className="space-y-4">
            <div className="rounded-xl border px-4 py-3 text-[13px]" style={{ borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }}>
              Portal login created. The password is shown <b>now only</b> — store it before closing:
            </div>
            <div className="font-mono text-[13.5px] text-ink bg-white border border-line rounded-lg px-4 py-2.5">
              {portalCreds.username} · {portalCreds.password}
            </div>
            <p className="text-[12px] text-mute">The student signs in on the ARPIS Secondary page with their admission number and this password.</p>
            <Button variant="ghost" onClick={() => { setPortal(null); setPortalCreds(null); }}>Done</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-[13px] text-mute">
              {portal?.portal
                ? 'This student already has a portal login. Reset the password or disable self-service.'
                : 'Give this student a self-service login (username = admission number) so they can view their published results.'}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button icon={UserCog} onClick={() => portalAction(portal, portal?.portal ? 'reset' : 'enable')} disabled={busy}>
                {portal?.portal ? 'New password' : 'Enable portal'}
              </Button>
              {portal?.portal && (
                <Button variant="ghost" onClick={() => portalAction(portal, 'disable')} disabled={busy}>Disable login</Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- move modal ---------- */}
      <Modal open={!!moving} onClose={() => setMoving(null)} title={`Move ${moving?.name || ''}`}>
        <form onSubmit={submitMove} className="space-y-4">
          <p className="text-[13px] text-mute">Choose the class arm {moving?.name} joins in the current session.</p>
          <select className="field w-full" value={moving?.newClass || ''}
            onChange={(e) => setMoving({ ...moving, newClass: e.target.value })}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
          </select>
          <div className="flex gap-2.5 justify-end">
            <Button type="button" variant="ghost" onClick={() => setMoving(null)}>Cancel</Button>
            <Button type="submit" disabled={busy || moving?.newClass === moving?.class_id}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowLeftRight size={16} />} Move student
            </Button>
          </div>
        </form>
      </Modal>

      {/* ---------- CSV import modal ---------- */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import students (CSV)" wide>
        <form onSubmit={submitImport} className="space-y-4">
          <div className="rounded-xl border border-line bg-[#fafbfd] px-4 py-3 text-[13px] text-mute leading-relaxed flex items-start gap-2.5">
            <Info size={15} className="mt-0.5 shrink-0" style={{ color: RED }} />
            <span>
              Download the <b className="text-ink">Import template</b> first — it names this
              school's real class arms. Columns: admission number (leave blank to auto-number),
              names, gender, date of birth (2011-06-14 or 14/06/2011), class, guardian details.
              Valid rows are created; bad rows are reported individually.
            </span>
          </div>
          <input name="file" type="file" accept=".csv,text/csv" required
            className="field py-2.5" />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Import file</Button>
            <button type="button" onClick={downloadTemplate}
              className="text-[13px] text-mute hover:text-ink underline decoration-2"
              style={{ textDecorationColor: RED }}>Download template</button>
          </div>
          <AnimatePresence>
            {importResult && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
                <div className={`rounded-xl border px-4 py-3 text-[13px] ${importResult.failed === 0 ? '' : 'px-4'}`}
                  style={importResult.failed === 0
                    ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
                    : { borderColor: '#f0d9a8', background: '#fdf6e7', color: '#6b5518' }}>
                  {importResult.created} students created{importResult.failed ? `, ${importResult.failed} rows need attention` : '.'}
                  {importResult.session && <> — enrolled into <b>{importResult.session}</b></>}
                </div>
                {importResult.errors?.length > 0 && (
                  <div className="doc-sheet rounded-xl border border-line overflow-hidden">
                    <table className="w-full text-[12.5px]">
                      <thead><tr className="text-left text-[10.5px] font-mono uppercase tracking-wide text-mute border-b border-line">
                        <th className="px-3 py-2">CSV row</th><th className="px-3 py-2">Problem</th>
                      </tr></thead>
                      <tbody>
                        {importResult.errors.map((e, i) => (
                          <tr key={i} className="border-b border-line/60 last:border-0">
                            <td className="px-3 py-2 font-mono">{e.row || '—'}</td>
                            <td className="px-3 py-2">{e.error}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </form>
      </Modal>
    </div>
  );
}
