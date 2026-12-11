import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft, Pencil, Upload, Trash2, Loader2, User,
  GraduationCap, HeartPulse, Users2, Award, AlertTriangle,
} from 'lucide-react';
import { PageHeader, Button, Modal, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';

const STATUS_LABELS = { active: 'Active', graduated: 'Graduated', withdrawn: 'Withdrawn', transferred: 'Transferred' };
const VERDICTS = { promoted: 'Promoted', promoted_on_trial: 'Promoted on trial', advised_to_repeat: 'Advised to repeat' };

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('');
}

/**
 * Student profile — the school-portal person page: persistent header with the
 * student's photo, then sectioned records (identity, contact & home, guardian,
 * medical, academic snapshot). Teachers see; the admin edits.
 */
export default function StudentProfilePage({ studentId, myRole, onBack }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [s, setS] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoTick, setPhotoTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const [photoUrl, setPhotoUrl] = useState(null);
  const [banner, setBanner] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/${studentId}`);
      if (r.ok) setS(await r.json());
      // avatar needs the token too — fetch to a blob URL instead of a bare <img src>
      const pr = await authFetch(`${API}/api/secondary/students/${studentId}/photo?v=${photoTick}`);
      if (pr.ok) {
        setPhotoUrl(URL.createObjectURL(await pr.blob()));
      } else {
        setPhotoFailed(true);
      }
    } finally { setLoading(false); }
  }, [studentId, photoTick]);

  useEffect(() => { load(); setPhotoFailed(false); }, [load]);

  const openEdit = () => {
    setForm({
      first_name: s.first_name, middle_name: s.middle_name || '', last_name: s.last_name, gender: s.gender || '',
      date_of_birth: s.date_of_birth || '', student_phone: s.student_phone || '', student_email: s.student_email || '',
      home_address: s.home_address || '', state_of_origin: s.state_of_origin || '', lga: s.lga || '',
      blood_group: s.blood_group || '', genotype: s.genotype || '', previous_school: s.previous_school || '',
      house: s.house || '', health_notes: s.health_notes || '',
      guardian_name: s.guardian_name || '', guardian_phone: s.guardian_phone || '', guardian_email: s.guardian_email || '',
      fee_status: s.fee_status || '',
    });
    setErr('');
    setEditOpen(true);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/students/${studentId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setErr(d?.detail || 'Saving failed.'); return; }
      setEditOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(png|jpe?g)$/i.test(file.name) && !/^image\/(png|jpeg)$/.test(file.type)) {
      setErr('Only PNG or JPEG photos are accepted.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErr('Photos must be 2 MB or smaller.');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    const r = await authFetch(`${API}/api/secondary/students/${studentId}/photo`, { method: 'PUT', body: fd });
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      setErr(d?.detail || 'The photo failed to upload. Is the backend running?');
      return;
    }
    setBanner({ kind: 'ok', text: 'Photo saved — it prints on the report card.' });
    setPhotoTick((t) => t + 1);
    load();
  };

  const removePhoto = async () => {
    await authFetch(`${API}/api/secondary/students/${studentId}/photo`, { method: 'DELETE' });
    setPhotoFailed(true);
    load();
  };

  if (loading) return <Spinner label="Loading the student's record…" />;
  if (!s) return <EmptyState icon={User} title="Student not found" hint="The record may have been removed." />;

  const fullName = [s.last_name, s.first_name, s.middle_name].filter(Boolean).join(' ');

  const Field = ({ label, value, mono }) => (
    <div>
      <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-mute">{label}</div>
      <div className={`text-[14px] text-ink mt-1 ${mono ? 'font-mono text-[13px]' : ''}`}>{value || '—'}</div>
    </div>
  );

  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-mute hover:text-ink transition-colors">
        <ArrowLeft size={14} /> Student Registry
      </button>

      {/* ---- persistent person header ---- */}
      <div className="doc-sheet rounded-2xl border border-line p-6 flex flex-wrap items-center gap-6">
        <div className="relative w-24 h-24 rounded-2xl overflow-hidden border border-line bg-[#eef2f8] grid place-items-center shrink-0">
          {!photoFailed ? (
            <img src={photoUrl || ''} alt={fullName} className="w-full h-full object-cover"
              onError={() => setPhotoFailed(true)} />
          ) : (
            <span className="font-display text-[26px] font-semibold text-mute">{initials(fullName)}</span>
          )}
          {isAdmin && (
            <label className="absolute bottom-0 inset-x-0 bg-ink/80 text-white text-[10px] text-center py-1 cursor-pointer hover:bg-ink transition-colors">
              <Upload size={11} className="inline mx-0.5" /> {s.has_photo ? 'change photo' : 'add photo'}
              <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden onChange={uploadPhoto} />
            </label>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-semibold text-ink tracking-tight">{fullName}</h1>
            <span className="text-[10.5px] font-mono uppercase tracking-wide rounded-full px-2.5 py-1 border"
              style={s.status === 'active'
                ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
                : { borderColor: '#f0d9a8', background: '#fdf6e7', color: '#6b5518' }}>
              {STATUS_LABELS[s.status] || s.status}
            </span>
            {s.has_portal && (
              <span className="text-[10px] font-mono uppercase tracking-wide text-mute border border-line rounded-full px-2 py-0.5">portal on</span>
            )}
            {s.fee_status && (
              <span className="text-[10px] font-mono uppercase tracking-wide rounded-full px-2 py-0.5"
                style={s.fee_status === 'paid'
                  ? { background: '#edf9f1', color: '#17603c', border: '1px solid #bfe3cd' }
                  : { background: '#fdf6e7', color: '#8a6a10', border: '1px solid #f0d9a8' }}>
                fees: {s.fee_status === 'paid' ? 'paid' : s.fee_status === 'part_paid' ? 'part-paid' : 'owing'}
              </span>
            )}
          </div>
          <div className="text-[14px] text-mute mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            <span className="font-mono">{s.admission_number}</span>
            <span className="inline-flex items-center gap-1.5"><GraduationCap size={13} /> {s.current_class || 'Not enrolled'} · {s.current_session}</span>
            {s.house && <span className="inline-flex items-center gap-1.5"><Award size={13} /> {s.house} house</span>}
          </div>
        </div>
        {isAdmin && (
          <span className="flex items-center gap-2.5">
            {s.has_photo && (
              <Button variant="ghost" icon={Trash2} onClick={removePhoto}>Remove photo</Button>
            )}
            <Button icon={Pencil} onClick={openEdit}>Edit profile</Button>
          </span>
        )}
      </div>

      {/* documents strip */}
      <div className="doc-sheet rounded-xl border border-line px-5 py-4 mt-4 flex flex-wrap items-center gap-3">
        <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-mute mr-2">Documents</span>
        <button onClick={async () => {
          const r = await authFetch(`${API}/api/secondary/students/${s.student_id}/id-card.pdf`);
          if (!r.ok) return;
          const url = URL.createObjectURL(await r.blob());
          const a = document.createElement('a');
          a.href = url; a.download = `${s.admission_number.replace(/[^A-Za-z0-9]+/g, '_')}_id_card.pdf`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:opacity-80" style={{ color: RED }}>
          ID card
        </button>
        <button onClick={async () => {
          const r = await authFetch(`${API}/api/secondary/students/${s.student_id}/transcript.pdf`);
          if (!r.ok) return;
          const url = URL.createObjectURL(await r.blob());
          const a = document.createElement('a');
          a.href = url; a.download = `${s.admission_number.replace(/[^A-Za-z0-9]+/g, '_')}_transcript.pdf`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:opacity-80" style={{ color: RED }}>
          Transcript
        </button>
      </div>

      {/* medical alert banner */}
      {banner && (
        <div className="mt-4 rounded-xl border px-4 py-3 text-[13px]"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          <span className="flex-1">{banner.text}</span>
        </div>
      )}
      {s.health_notes && (
        <div className="mt-4 rounded-xl border px-4 py-3 text-[13px] flex items-start gap-2"
          style={{ borderColor: '#f0d9a8', background: '#fdf6e7', color: '#6b5518' }}>
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span><b>Medical note:</b> {s.health_notes}</span>
        </div>
      )}

      {/* ---- sectioned records ---- */}
      <div className="grid md:grid-cols-2 gap-4 mt-6">
        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-4">Identity</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Field label="Admission no" value={s.admission_number} mono />
            <Field label="Gender" value={s.gender ? s.gender[0].toUpperCase() + s.gender.slice(1) : null} />
            <Field label="Date of birth" value={s.date_of_birth} />
            <Field label="Admitted" value={s.admission_date} />
          </div>
        </div>

        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-4">Contact & home</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Field label="Student phone" value={s.student_phone} mono />
            <Field label="Student email" value={s.student_email} />
            <div className="col-span-2"><Field label="Home address" value={s.home_address} /></div>
            <Field label="State of origin" value={s.state_of_origin} />
            <Field label="LGA" value={s.lga} />
          </div>
        </div>

        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-4 flex items-center gap-2">
            <Users2 size={15} /> Guardian
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Field label="Guardian name" value={s.guardian_name} />
            <Field label="Guardian phone" value={s.guardian_phone} mono />
            <div className="col-span-2"><Field label="Guardian email" value={s.guardian_email} /></div>
          </div>
        </div>

        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-4 flex items-center gap-2">
            <HeartPulse size={15} /> Medical & welfare
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <div><Field label="Blood group" value={s.blood_group} /></div>
            <div><Field label="Genotype" value={s.genotype} /></div>
            <div className="col-span-2"><Field label="Notes" value={s.health_notes} /></div>
          </div>
        </div>

        <div className="doc-sheet rounded-xl border border-line p-5 md:col-span-2">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-4">Academic record</h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-mute mb-2.5">Enrollment history</div>
              {s.enrollments.map((e) => (
                <div key={e.session + e.class} className="flex items-center justify-between py-2 border-b border-line/70 last:border-0 text-[13px]">
                  <span className="text-ink font-medium">{e.class}</span>
                  <span className="text-mute">{e.session}{e.is_current ? ' · current' : ''}</span>
                </div>
              ))}
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-mute mb-2.5">Published results</div>
              {s.published_results.length === 0 ? (
                <p className="text-[13px] text-mute">No published terms yet.</p>
              ) : s.published_results.map((p) => (
                <div key={p.session + p.term} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-line/70 last:border-0 text-[13px]">
                  <span className="text-ink font-medium">{p.session} · Term {p.term}</span>
                  <span className="font-mono text-mute">{p.total_mark != null ? `${p.total_mark} marks · ` : ''}{p.average != null ? `${p.average}%` : '—'}</span>
                  {p.verdict && <span className="text-[10.5px] rounded-full px-2 py-0.5" style={{ background: '#edf9f1', color: '#17603c' }}>{VERDICTS[p.verdict]}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ---- edit modal ---- */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit ${fullName}`} wide>
        <form onSubmit={saveEdit} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            {[['First name', 'first_name'], ['Middle name', 'middle_name'], ['Last name', 'last_name']].map(([l, k]) => (
              <div key={k}>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">{l}</label>
                <input className="field" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Date of birth</label>
              <input type="date" className="field" value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Gender</label>
              <select className="field" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Not set</option>
                <option value="male">Male</option><option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">House</label>
              <input className="field" value={form.house} onChange={(e) => setForm({ ...form, house: e.target.value })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Student phone</label>
              <input className="field" value={form.student_phone} onChange={(e) => setForm({ ...form, student_phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Student email</label>
              <input className="field" value={form.student_email} onChange={(e) => setForm({ ...form, student_email: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Home address</label>
            <input className="field" value={form.home_address} onChange={(e) => setForm({ ...form, home_address: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            {[['State of origin', 'state_of_origin'], ['LGA', 'lga'], ['Blood group', 'blood_group'], ['Genotype', 'genotype']].map(([l, k]) => (
              <div key={k}>
                <label className="block text-[12px] font-semibold text-mute mb-1.5">{l}</label>
                <input className="field" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Previous school</label>
              <input className="field" value={form.previous_school} onChange={(e) => setForm({ ...form, previous_school: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Medical notes</label>
              <input className="field" value={form.health_notes} onChange={(e) => setForm({ ...form, health_notes: e.target.value })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Fee status</label>
              <select className="field" value={form.fee_status || ''}
                onChange={(e) => setForm({ ...form, fee_status: e.target.value })}>
                <option value="">Not set</option>
                <option value="paid">Paid</option>
                <option value="part_paid">Part-paid</option>
                <option value="owing">Owing</option>
              </select>
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Guardian</label>
            <div className="grid sm:grid-cols-3 gap-3">
              <input className="field" placeholder="Name" value={form.guardian_name}
                onChange={(e) => setForm({ ...form, guardian_name: e.target.value })} />
              <input className="field" placeholder="Phone" value={form.guardian_phone}
                onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })} />
              <input className="field" placeholder="Email" value={form.guardian_email}
                onChange={(e) => setForm({ ...form, guardian_email: e.target.value })} />
            </div>
          </div>
          {err && (
            <div className="text-[12.5px] rounded-lg px-3 py-2.5" style={{ background: '#fdecec', color: '#a4241e', border: '1px solid #f5c6c4' }}>
              {err}
            </div>
          )}
          <Button type="submit" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Pencil size={16} />} Save profile</Button>
        </form>
      </Modal>
    </div>
  );
}
