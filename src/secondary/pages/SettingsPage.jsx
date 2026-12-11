import { useCallback, useEffect, useState } from 'react';
import { Settings2, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { PageHeader, Button, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

/**
 * Settings — the school's calculation and ranking configuration.
 * The report-card engine reads exactly these values.
 */
export default function SettingsPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [st, setSt] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const load = useCallback(async () => {
    const r = await authFetch(`${API}/api/secondary/settings`);
    if (r.ok) {
      const d = await r.json();
      setSt(d);
      setForm({
        position_scope: d.position_scope || 'arm',
        rank_method: d.rank_method || 'competition',
        cumulative_method: d.cumulative_method || 'equal_mean',
        w1: Math.round((d.cumulative_weights?.['1'] ?? 0.2) * 100),
        w2: Math.round((d.cumulative_weights?.['2'] ?? 0.3) * 100),
        w3: Math.round((d.cumulative_weights?.['3'] ?? 0.5) * 100),
        promoted_at: d.promotion?.promoted_at ?? 50,
        trial_min: d.promotion?.trial_min ?? 46,
        repeat_below: d.promotion?.repeat_below ?? 45,
        core_pass_at: d.promotion?.core_pass_at ?? 50,
        core_subjects: (d.promotion?.core_subjects || []).join(', '),
        admission_prefix: d.admission_prefix || 'ADM',
        attendance_required_pct: d.attendance_required_pct ?? 90,
        school_phone: d.school_phone || '',
        school_email: d.school_email || '',
        school_address: d.school_address || '',
      });
    }
  }, []);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setBanner(null);
    try {
      const payload = {
        position_scope: form.position_scope,
        rank_method: form.rank_method,
        cumulative_method: form.cumulative_method,
        cumulative_weights: { 1: Number(form.w1) || 0, 2: Number(form.w2) || 0, 3: Number(form.w3) || 0 },
        promotion: {
          promoted_at: Number(form.promoted_at), trial_min: Number(form.trial_min),
          repeat_below: Number(form.repeat_below), core_pass_at: Number(form.core_pass_at),
          core_subjects: form.core_subjects.split(',').map((x) => x.trim()).filter(Boolean),
        },
        admission_prefix: form.admission_prefix,
        attendance_required_pct: form.attendance_required_pct,
        school_phone: form.school_phone.trim(),
        school_email: form.school_email.trim(),
        school_address: form.school_address.trim(),
      };
      const r = await authFetch(`${API}/api/secondary/settings`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Saving failed.' });
      else { setBanner({ kind: 'ok', text: 'Settings saved — the report cards apply them from the next publish.' }); setSt(d.settings); }
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  if (!st || !form) return <Spinner label="Loading settings…" />;

  const Label = ({ children }) => (
    <label className="block text-[12px] font-semibold text-mute mb-1.5">{children}</label>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Administration · Settings"
        title="Settings"
        subtitle="Ranking, cumulative averages and promotion thresholds — applied by the engine at publish time."
      />

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px] flex items-start gap-2"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.kind === 'ok' ? <CheckCircle2 size={14} className="mt-0.5" /> : <AlertTriangle size={14} className="mt-0.5" />}
          <span className="flex-1">{banner.text}</span>
        </div>
      )}

      <form onSubmit={save} className="space-y-5 max-w-3xl">
        {/* ranking */}
        <div className="doc-sheet rounded-xl border border-line p-5">
          <div className="flex items-center gap-2 mb-4">
            <Settings2 size={15} className="text-mute" />
            <h3 className="font-display text-[15.5px] font-semibold text-ink">Ranking &amp; positions</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Position scope</Label>
              <select className="field w-full" value={form.position_scope} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, position_scope: e.target.value })}>
                <option value="arm">Per class arm (JSS1 A)</option>
                <option value="cohort">Level cohort (all arms combined)</option>
              </select>
            </div>
            <div>
              <Label>Rank method for ties</Label>
              <select className="field w-full" value={form.rank_method} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, rank_method: e.target.value })}>
                <option value="competition">Competition (1, 2, 2, 4)</option>
                <option value="dense">Dense (1, 2, 2, 3)</option>
              </select>
            </div>
          </div>
        </div>

        {/* cumulative */}
        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-1">Cumulative averages</h3><p className="text-[12px] text-mute mb-3">How the third-term annual score is built from the three terms.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Method</Label>
              <select className="field w-full" value={form.cumulative_method} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, cumulative_method: e.target.value })}>
                <option value="equal_mean">Equal mean of the three terms</option>
                <option value="weighted">Weighted (term weights below)</option>
              </select>
            </div>
            <div>
              <Label>Term weights (%) - must total 100</Label>
              <div className="flex items-center gap-2">
                {[1, 2, 3].map((k) => (
                  <input key={k} className="field w-[72px] text-center" inputMode="numeric"
                    value={form[`w${k}`]} disabled={!isAdmin || form.cumulative_method !== 'weighted'}
                    onChange={(e) => setForm({ ...form, [`w${k}`]: e.target.value.replace(/[^\d]/g, '') })} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* promotion */}
        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-1">Promotion verdicts</h3><p className="text-[12px] text-mute mb-3">Thresholds the engine applies on the third-term annual average.</p>
          <div className="grid sm:grid-cols-4 gap-3">
            {[['Promotion average', 'promoted_at'], ['Trial band from', 'trial_min'],
              ['Repeat below', 'repeat_below'], ['Core pass mark', 'core_pass_at']].map(([l, k]) => (
              <div key={k}>
                <Label>{l}</Label>
                <input className="field text-center" inputMode="decimal" value={form[k]} disabled={!isAdmin}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <div className="mt-3">
            <Label>Core subjects (comma-separated)</Label>
            <input className="field w-full" value={form.core_subjects} disabled={!isAdmin}
              onChange={(e) => setForm({ ...form, core_subjects: e.target.value })} />
          </div>
        </div>

        {/* school contact - prints on the report card header */}
        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-1">School contact details</h3>
          <p className="text-[12px] text-mute mb-4">Shown on every report card so parents can reach the school office.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>School phone</Label>
              <input className="field" value={form.school_phone} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, school_phone: e.target.value })} />
            </div>
            <div>
              <Label>School email</Label>
              <input className="field" value={form.school_email} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, school_email: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <Label>School address</Label>
              <input className="field" value={form.school_address} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, school_address: e.target.value })} />
            </div>
          </div>
        </div>

        {/* records */}
        <div className="doc-sheet rounded-xl border border-line p-5">
          <h3 className="font-display text-[15.5px] font-semibold text-ink mb-4">Records</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Admission number prefix</Label>
              <input className="field" value={form.admission_prefix} disabled={!isAdmin} maxLength={8}
                onChange={(e) => setForm({ ...form, admission_prefix: e.target.value.toUpperCase() })} />
            </div>
            <div>
              <Label>Attendance required to sit exams (%)</Label>
              <input className="field" inputMode="numeric" value={form.attendance_required_pct} disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, attendance_required_pct: e.target.value.replace(/[^\d]/g, '') })} />
            </div>
          </div>
        </div>

        {isAdmin && (
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : null} Save settings
          </Button>
        )}
      </form>
    </div>
  );
}
