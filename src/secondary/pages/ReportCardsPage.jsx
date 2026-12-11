import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Loader2, Printer, FileDown, CircleCheck, AlertTriangle, MessageSquareText, Mail, Upload } from 'lucide-react';
import { PageHeader, Button, EmptyState, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';

const VERDICT_LABELS = {
  promoted: 'Promoted',
  promoted_on_trial: 'Promoted on trial',
  advised_to_repeat: 'Advised to repeat',
};

/**
 * Report Cards — the administrator's publishing desk: pick a term, approve
 * everything is done, publish, then print branded report cards per student.
 */
export default function ReportCardsPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [terms, setTerms] = useState([]);
  const [termId, setTermId] = useState('');
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [remarkRow, setRemarkRow] = useState(null);
  const [remarkForm, setRemarkForm] = useState({ teacher: '', principal: '', present: '', absent: '' });
  const [remarkBusy, setRemarkBusy] = useState(false);
  const [sendRow, setSendRow] = useState(null);        // prepare-and-email dialog
  const [sendForm, setSendForm] = useState({ teacher: '', principal: '', present: '', absent: '' });
  const [sendBusy, setSendBusy] = useState(false);
  const [signatures, setSignatures] = useState({}); // {kind: updated_at}
  const [sigBusy, setSigBusy] = useState('');
  const [emailBusy, setEmailBusy] = useState(null);
  const [smsBusy, setSmsBusy] = useState('');
  const [photoTick, setPhotoTick] = useState(0);

  useEffect(() => {
    (async () => {
      const [cr, sr] = await Promise.all([
        authFetch(`${API}/api/secondary/classes`),
        authFetch(`${API}/api/secondary/sessions`),
      ]);
      if (cr.ok) setClasses(await cr.json());
      if (sr.ok) {
        const sessions = await sr.json();
        const active = sessions.find((s) => s.is_active) || sessions[0];
        if (active) {
          setTerms(active.terms.map((t) => ({ ...t, session: active.session_name })));
          setTermId((active.terms.find((t) => t.is_current) || active.terms[0] || {}).id || '');
        }
      }
    })();
  }, []);

  const currentTerm = useMemo(() => terms.find((t) => t.id === termId), [terms, termId]);

  const load = useCallback(async () => {
    if (!termId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ term_id: termId });
      if (classId) params.set('class_id', classId);
      const r = await authFetch(`${API}/api/secondary/results/term/${termId}${classId ? `?class_id=${classId}` : ''}`);
      if (r.ok) {
        setResults(await r.json());
        setBanner(null);
      } else {
        setResults(null);
        setBanner(null); // unpublished → the CTA explains itself
      }
    } finally { setLoading(false); }
  }, [termId, classId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    authFetch(`${API}/api/secondary/signatures`).then((r) => (r.ok ? r.json() : {})).then(setSignatures).catch(() => {});
  }, []);


  const publish = async () => {
    if (!termId || busy) return;
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/results/publish?term_id=${termId}`, { method: 'POST' });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Publishing failed.' });
      else setBanner({ kind: 'ok', text: d.message || 'Published.' });
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const uploadSignature = async (kind, e) => {
    const file = e.target.files?.[0];
    if (!file || sigBusy) return;
    setSigBusy(kind);
    const fd = new FormData();
    fd.append('file', file);
    const r = await authFetch(`${API}/api/secondary/signatures/${kind}`, { method: 'PUT', body: fd });
    const d = await r.json().catch(() => null);
    if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Upload failed.' });
    else setBanner({ kind: 'ok', text: 'Signature saved — it prints above every signature line.' });
    setSigBusy('');
    setPhotoTick((t) => t + 1);
    authFetch(`${API}/api/secondary/signatures`).then((rr) => (rr.ok ? rr.json() : {})).then(setSignatures).catch(() => {});
  };

  const removeSignature = async (kind) => {
    await authFetch(`${API}/api/secondary/signatures/${kind}`, { method: 'DELETE' });
    setPhotoTick((t) => t + 1);
    authFetch(`${API}/api/secondary/signatures`).then((rr) => (rr.ok ? rr.json() : {})).then(setSignatures).catch(() => {});
  };

  const openSend = (row) => {
    setSendForm({
      teacher: r_teacherOf(row) || '',
      principal: r_principalOf(row) || '',
      present: row.attendance?.days_present ?? '',
      absent: row.attendance?.days_absent ?? '',
    });
    setSendRow(row);
  };

  const r_teacherOf = (row) => row.teacher_remark || '';
  const r_principalOf = (row) => row.principal_remark || '';

  const sendPrepared = async (e) => {
    e.preventDefault();
    if (!sendRow || sendBusy) return;
    setSendBusy(true);
    try {
      // individual remarks + attendance first, then the email carries what was typed
      const rr = await authFetch(`${API}/api/secondary/results/remarks`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term_id: termId, student_id: sendRow.student_id,
          teacher_remark: sendForm.teacher, principal_remark: sendForm.principal,
          attendance: { days_present: sendForm.present, days_absent: sendForm.absent },
        }),
      });
      const rd = await rr.json().catch(() => null);
      if (!rr.ok) { setBanner({ kind: 'err', text: rd?.detail || 'Saving the remarks failed.' }); return; }
      const r = await authFetch(`${API}/api/secondary/results/${termId}/email`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: sendRow.student_id }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Sending failed.' });
      else if (d.sent > 0) setBanner({ kind: 'ok', text: `${sendRow.name}'s report card emailed with these remarks.` });
      else setBanner({ kind: 'err', text: `${sendRow.name}: ${d.failed?.[0]?.reason || 'no guardian email on file'}` });
      setSendRow(null);
      load();
    } finally { setSendBusy(false); }
  };

  const emailAll = async () => {
    if (emailBusy || !results) return;
    setEmailBusy('all');
    try {
      const r = await authFetch(`${API}/api/secondary/results/${termId}/email`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Sending failed.' });
      else {
        const parts = [`${d.sent} emailed`, d.skipped_no_email ? `${d.skipped_no_email} skipped (no guardian email)` : '', (d.failed || []).filter((f) => f.reason !== 'no guardian email on file').length ? 'see log' : '']
          .filter(Boolean);
        setBanner({ kind: d.sent === 0 ? 'err' : 'ok', text: parts.join(' · ') || 'Nothing to send.' });
      }
    } finally { setEmailBusy(null); }
  };

  const smsAll = async () => {
    if (smsBusy || !results) return;
    setSmsBusy('all');
    try {
      const r = await authFetch(`${API}/api/secondary/results/${termId}/notify-sms`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'The SMS request failed.' });
      else {
        const fail = (d.failed || []).filter((f) => !String(f.reason || '').startsWith('gateway is not configured'));
        setBanner({
          kind: d.sent === 0 && (d.failed || []).length ? 'err' : 'ok',
          text: `${d.sent} sent` + (d.skipped_no_phone ? `, ${d.skipped_no_phone} without a guardian phone` : '') +
            (fail.length ? `, ${fail.length} failed: ${fail[0].reason}` : d.sent === 0 && (d.failed || [])[0]?.error ? ` - ${d.failed[0].error}` : ''),
        });
      }
    } finally { setSmsBusy(''); }
  };

  const openRemarks = (r) => {
    setRemarkRow(r);
    setRemarkForm({
      teacher: r.teacher_remark || '', principal: r.principal_remark || '',
      present: r.attendance?.days_present ?? '', absent: r.attendance?.days_absent ?? '',
    });
  };

  const saveRemarks = async (e) => {
    e.preventDefault();
    if (!remarkRow || remarkBusy) return;
    setRemarkBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/results/remarks`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term_id: termId, student_id: remarkRow.student_id,
          teacher_remark: remarkForm.teacher, principal_remark: remarkForm.principal,
          attendance: { days_present: remarkForm.present, days_absent: remarkForm.absent },
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Saving failed.' });
      else setBanner({ kind: 'ok', text: 'Remarks saved — republish to refresh the printed cards.' });
      setRemarkRow(null);
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setRemarkBusy(false); }
  };

  const staffPdf = async (studentId, termId, filename) => {
    // PDFs need the Authorization header — a plain <a href> would ride with
    // no token and be refused by the auth gate. Fetch to a blob, then open.
    const r = await authFetch(`${API}/api/secondary/results/student/${studentId}/report-card.pdf?term_id=${termId}`);
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      setBanner({ kind: 'err', text: d?.detail || "The report card could not be opened." });
      return;
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'report-card.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const downloadAll = async () => {
    if (!results) return;
    for (const r of results.results) {
      await staffPdf(r.student_id, termId,
        `${String(r.name).replace(/[^A-Za-z0-9]+/g, '_')}_${r.admission_number.replace(/[^A-Za-z0-9]+/g, '_')}_report-card.pdf`);
      await new Promise((res) => setTimeout(res, 350)); // let the browser queue the downloads
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Results · Publishing"
        title="Report Cards"
        subtitle="Publish the term once the exam officer approves every batch — then print the branded report cards."
        actions={isAdmin && currentTerm && !currentTerm.result_published && (
          <Button icon={Award} onClick={publish} disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : null} Publish {currentTerm.session}, Term {currentTerm.term_number}
          </Button>
        )}
      />

      <div className="grid sm:grid-cols-2 gap-2.5 mb-5 max-w-2xl">
        <select className="field" value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">All class arms</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.display_name}</option>)}
        </select>
        <select className="field" value={termId} onChange={(e) => setTermId(e.target.value)}>
          {terms.map((t) => (
            <option key={t.id} value={t.id}>
              {t.session} · Term {t.term_number}{t.result_published ? ' · published' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* official signatures — admins only */}
      {isAdmin && (
        <div className="doc-sheet rounded-xl border border-line p-5 mb-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="font-display text-[15.5px] font-semibold text-ink">Official signatures</h3>
              <p className="text-[12.5px] text-mute mt-1">PNG with a transparent background works best — these print above every signature line on published report cards.</p>
            </div>
            <button onClick={emailAll} disabled={emailBusy || !results || !results.results.length}
              className="inline-flex items-center gap-2 rounded-lg text-white text-[12.5px] font-semibold px-4 py-2.5 hover:opacity-90 disabled:opacity-45 shadow"
              style={{ background: '#c8282c' }}>
              {emailBusy === 'all' ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />}
              Email all guardians{results?.results?.length ? ` (${results.results.length})` : ''}
            </button>
          <button onClick={smsAll} disabled={smsBusy || !results || !results.results.length}
            className="inline-flex items-center gap-2 rounded-lg text-white text-[12.5px] font-semibold px-4 py-2.5 hover:opacity-90 disabled:opacity-45 shadow"
            style={{ background: '#2c5697' }}>
            {smsBusy === 'all' ? <Loader2 size={15} className="animate-spin" /> : <MessageSquareText size={15} />}
            SMS all parents{results?.results?.length ? ` (${results.results.length})` : ''}
          </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            {[['class_teacher', 'Class teacher signature'], ['principal', 'Principal signature']].map(([kind, label]) => (
              <div key={kind} className="rounded-xl border border-line bg-[#fafbfd] p-4 flex items-center gap-4">
                <div className="w-28 h-16 rounded-lg border border-line bg-white grid place-items-center overflow-hidden shrink-0">
                  {signatures[kind] ? (
                    <img src={`${API}/api/secondary/signatures/${kind}?v=${photoTick}`} alt={label} className="max-w-full max-h-full object-contain" />
                  ) : (
                    <span className="text-[10.5px] font-mono uppercase text-mute">empty</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink">{label}</div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer" style={{ color: RED }}>
                      {sigBusy === kind ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload
                      <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden disabled={sigBusy === kind}
                        onChange={(e) => uploadSignature(kind, e)} />
                    </label>
                    {signatures[kind] && (
                      <button onClick={() => removeSignature(kind)} className="text-[11.5px] text-mute hover:text-[#a4241e]">Remove</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px] flex items-start gap-2"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          {banner.kind === 'ok' ? <CircleCheck size={14} className="mt-0.5" /> : <AlertTriangle size={14} className="mt-0.5" />}
          <span className="flex-1">{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-[12px] underline shrink-0 opacity-70 hover:opacity-100">dismiss</button>
        </div>
      )}

      {loading ? <Spinner label="Checking publication…" /> : !results || results.results.length === 0 ? (
        <EmptyState
          icon={Award}
          title={currentTerm?.result_published ? 'No published results in this class arm' : 'This term is not published yet'}
          hint={isAdmin
            ? 'The Publish button appears when the term is chosen. Every submitted batch must be approved by the exam officer first.'
            : 'Publishing is done by the school administrator after the exam officer approves all batches.'}
        />
      ) : (
        <div className="doc-sheet rounded-xl border border-line overflow-hidden">
          <div className="px-4 py-3 border-b border-line bg-[#fafbfd] flex flex-wrap items-center gap-3 text-[12.5px]">
            <CircleCheck size={14} style={{ color: '#1f7a4d' }} />
            <span className="text-ink font-medium">Published</span>
            <span className="text-mute">{new Date(results.published_at).toLocaleString()}</span>
            <button onClick={downloadAll}
              className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:opacity-80"
              style={{ color: RED }}>
              <Printer size={14} /> Print report cards ({results.results.length})
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-[#fafbfd]">
                  <th className="px-4 py-3">Pos</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 whitespace-nowrap">Admission №</th>
                  <th className="px-4 py-3 whitespace-nowrap">Class arm</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Average</th>
                  <th className="px-4 py-3 whitespace-nowrap">Verdict</th>
                  <th className="px-4 py-3 text-right">Report card</th>
                </tr>
              </thead>
              <tbody>
                {results.results.map((r, i) => (
                  <motion.tr key={r.id}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(i * 0.02, 0.4) }}
                    className="border-b border-line/70 last:border-0 hover:bg-[#f7f9fc] transition-colors">
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <span className="inline-grid place-items-center w-6 h-6 rounded-lg text-[11.5px] font-bold"
                        style={r.position === 1 ? { background: '#fdf6e7', color: '#8a6a10' } : { background: '#f3f5f9', color: '#5b6a86' }}>
                        {r.position}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{r.name}</td>
                    <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap">{r.admission_number}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{r.class}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{r.total_mark?.toFixed(1) ?? '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">{r.average != null ? `${r.average}%` : '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.promotion_verdict
                        ? <span className="text-[11px] font-semibold rounded-full px-2 py-1"
                            style={{ background: '#edf9f1', color: '#17603c' }}>{VERDICT_LABELS[r.promotion_verdict]}</span>
                        : <span className="text-mute">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-2">
                        <button onClick={() => openRemarks(r)} title="Remarks & attendance"
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-mute hover:text-ink">
                          <MessageSquareText size={14} /> Remarks
                        </button>
                        <button onClick={() => openSend(r)} title="Prepare & email to guardian"
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-mute hover:text-ink">
                          <Mail size={14} /> Send
                        </button>
                        <button onClick={() => staffPdf(r.student_id, termId,
                          `${String(r.name).replace(/[^A-Za-z0-9]+/g, '_')}_report-card.pdf`)}
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:opacity-80" style={{ color: RED }}>
                          <FileDown size={14} /> PDF
                        </button>
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 text-[11.5px] text-mute border-t border-line bg-[#fafbfd]">
            {results.results.length} students{results.results[0]?.position_scope ? ` · positions by ${results.results[0].position_scope === 'arm' ? 'class arm' : 'level cohort'}` : ''}
          </div>
        </div>
      )}

      {/* ---------- remarks + attendance modal ---------- */}
      <Modal open={!!remarkRow} onClose={() => setRemarkRow(null)} title={`Remarks — ${remarkRow?.name || ''}`}>
        <form onSubmit={saveRemarks} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Class teacher's remark</label>
            <textarea rows={2} className="field" value={remarkForm.teacher}
              onChange={(e) => setRemarkForm({ ...remarkForm, teacher: e.target.value })}
              placeholder="e.g. A brilliant term — keep the momentum in mathematics." />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Principal's remark</label>
            <textarea rows={2} className="field" value={remarkForm.principal}
              onChange={(e) => setRemarkForm({ ...remarkForm, principal: e.target.value })}
              placeholder="e.g. Keep it up." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Days present</label>
              <input inputMode="numeric" className="field" value={remarkForm.present}
                onChange={(e) => setRemarkForm({ ...remarkForm, present: e.target.value.replace(/[^\d]/g, '') })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Days absent</label>
              <input inputMode="numeric" className="field" value={remarkForm.absent}
                onChange={(e) => setRemarkForm({ ...remarkForm, absent: e.target.value.replace(/[^\d]/g, '') })} />
            </div>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="ghost" onClick={() => setRemarkRow(null)}>Cancel</Button>
            <Button type="submit" disabled={remarkBusy || (!remarkForm.teacher.trim() && !remarkForm.principal.trim() && remarkForm.present === '' && remarkForm.absent === '')}>
              Save remarks
            </Button>
          </div>
          <p className="text-[11.5px] text-mute">
            After saving, press <b>Publish</b> again (top right) to refresh the printed cards — republishing never changes marks.
          </p>
        </form>
      </Modal>

      {/* prepare & send: individual remarks before the email goes out */}
      <Modal open={!!sendRow} onClose={() => setSendRow(null)} title={`Prepare report card - ${sendRow?.name || ''}`}>
        <form onSubmit={sendPrepared} className="space-y-4">
          <p className="text-[13px] text-mute">
            These remarks are <b className="text-ink">individual to {sendRow?.name}</b> - they print on the
            card under the signature lines. Everything else on the card is the same template.
          </p>
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Class teacher's remark</label>
            <textarea rows={2} className="field" value={sendForm.teacher}
              onChange={(e) => setSendForm({ ...sendForm, teacher: e.target.value })}
              placeholder="e.g. An outstanding term - keep the consistency next session." />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-mute mb-1.5">Principal's remark</label>
            <textarea rows={2} className="field" value={sendForm.principal}
              onChange={(e) => setSendForm({ ...sendForm, principal: e.target.value })}
              placeholder="e.g. Keep it up." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Days present</label>
              <input inputMode="numeric" className="field" value={sendForm.present}
                onChange={(e) => setSendForm({ ...sendForm, present: e.target.value.replace(/[^\d]/g, '') })} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Days absent</label>
              <input inputMode="numeric" className="field" value={sendForm.absent}
                onChange={(e) => setSendForm({ ...sendForm, absent: e.target.value.replace(/[^\d]/g, '') })} />
            </div>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="ghost" onClick={() => setSendRow(null)}>Cancel</Button>
            <Button type="submit" icon={Mail} disabled={sendBusy}>
              {sendBusy ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />} Save &amp; send to guardian
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
