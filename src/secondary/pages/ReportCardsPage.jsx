import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Checkbox, Group, Paper, Select, Stack, Text,
} from '@mantine/core';
import {
  IconAward as Award,
  IconLoader2 as Loader2,
  IconPrinter as Printer,
  IconFileDownload as FileDown,
  IconCircleCheck as CircleCheck,
  IconAlertTriangle as AlertTriangle,
  IconMessage as MessageSquareText,
  IconMail as Mail,
  IconUpload as Upload,
  IconRefresh as RefreshCw,
  IconListCheck as ListChecks,
  IconSparkles as Sparkles,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './ReportCardsPage.module.css';

/* The signature route is behind the JWT gate, so a bare <img> gets a 401.
   Fetch it with the session token and show the resulting blob URL. */
function SignatureImage({ kind, tick, alt, className }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let objectUrl = null;
    authFetch(`${API}/api/secondary/signatures/${kind}?v=${tick}`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!alive || !blob || !blob.size) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [kind, tick]);
  if (failed) return <span className={styles.sigEmpty}>unavailable</span>;
  if (!src) return null;
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}

const VERDICT_LABELS = {
  promoted: 'Promoted',
  promoted_on_trial: 'Promoted on trial',
  advised_to_repeat: 'Advised to repeat',
};

const REVIEW_VERDICT_LABELS = {
  ready: 'Ready to publish',
  review: 'Worth a look',
  not_ready: 'Not ready',
};

const BATCH_STATUS = {
  approved: 'Approved',
  submitted: 'Awaiting the exam officer',
  under_review: 'Under review',
  returned: 'Returned for correction',
  draft: 'Draft — not submitted',
  not_started: 'No marks yet',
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
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [broadOpen, setBroadOpen] = useState(false);
  const [remarkRow, setRemarkRow] = useState(null);
  const [remarkForm, setRemarkForm] = useState({ teacher: '', principal: '', present: '', absent: '', source: '' });
  const [remarkBusy, setRemarkBusy] = useState(false);
  const [sendRow, setSendRow] = useState(null);        // prepare-and-email dialog
  const [sendForm, setSendForm] = useState({ teacher: '', principal: '', present: '', absent: '', source: '' });
  const [sendBusy, setSendBusy] = useState(false);
  const [signatures, setSignatures] = useState({}); // {kind: updated_at}
  const [sigBusy, setSigBusy] = useState('');
  const [emailBusy, setEmailBusy] = useState(null);
  const [smsBusy, setSmsBusy] = useState('');
  const [notify, setNotify] = useState(null); // 'email' | 'sms' confirmation
  const [dlProgress, setDlProgress] = useState(null); // {done, total}
  const [photoTick, setPhotoTick] = useState(0);
  const [publishOpen, setPublishOpen] = useState(false);
  const [readiness, setReadiness] = useState(null);
  const [allowPartial, setAllowPartial] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [readinessErr, setReadinessErr] = useState('');
  const [aiStatus, setAiStatus] = useState(null);      // {configured, model}
  const [aiBusy, setAiBusy] = useState(false);          // generating a draft
  const [aiOpen, setAiOpen] = useState(false);
  const [aiRows, setAiRows] = useState([]);             // editable proposals
  const [aiMeta, setAiMeta] = useState(null);           // class/model/usage
  const [aiApplying, setAiApplying] = useState(null);   // {done,total}
  const [aiFailures, setAiFailures] = useState([]);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [review, setReview] = useState(null);           // pre-publish review
  const [reviewErr, setReviewErr] = useState('');

  const loadTerms = useCallback(async () => {
    const sr = await authFetch(`${API}/api/secondary/sessions`);
    if (!sr.ok) return;
    const sessions = await sr.json();
    const nextTerms = sessions.flatMap((s) => (s.terms || []).map((t) => ({
      ...t, session: s.session_name, session_active: s.is_active,
    }))).sort((a, b) => b.session.localeCompare(a.session) || a.term_number - b.term_number);
    if (!nextTerms.length) return;
    setTerms(nextTerms);
    setTermId((prev) => (prev && nextTerms.some((t) => t.id === prev)
      ? prev
      : ((nextTerms.find((t) => t.is_current)
          || nextTerms.find((t) => t.session_active)
          || nextTerms[0]).id)));
  }, []);

  useEffect(() => {
    (async () => {
      const cr = await authFetch(`${API}/api/secondary/classes`);
      if (cr.ok) setClasses(await cr.json());
      await loadTerms();
    })();
  }, [loadTerms]);

  const currentTerm = useMemo(() => terms.find((t) => t.id === termId), [terms, termId]);

  const load = useCallback(async () => {
    if (!termId) return;
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams({ term_id: termId });
      if (classId) params.set('class_id', classId);
      const r = await authFetch(`${API}/api/secondary/results/term/${termId}${classId ? `?class_id=${classId}` : ''}`);
      if (r.ok) {
        setResults(await r.json());
        setBanner(null);
      } else {
        const d = await r.json().catch(() => null);
        setResults(null);
        // A 404 means the term simply is not published yet. Anything else is a
        // failure to load — it must not masquerade as "not published".
        if (r.status !== 404) {
          setLoadError(d?.detail || 'The published results could not be loaded.');
        }
      }
    } catch {
      setResults(null);
      setLoadError('Could not reach the server — the published results did not load.');
    } finally { setLoading(false); }
  }, [termId, classId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    authFetch(`${API}/api/secondary/signatures`).then((r) => (r.ok ? r.json() : {})).then(setSignatures).catch(() => {});
  }, []);

  useEffect(() => {
    authFetch(`${API}/api/secondary/ai/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);


  const openPublish = async () => {
    if (!termId || busy) return;
    setPublishOpen(true);
    setReadiness(null);
    setReadinessErr('');
    setAllowPartial(false);
    setConfirmPublish(false);
    setReview(null);
    setReviewErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/results/readiness?term_id=${termId}`);
      const d = await r.json().catch(() => null);
      if (!r.ok) { setReadinessErr(d?.detail || 'Could not check the term.'); return; }
      setReadiness(d);
      setAllowPartial(false);
    } catch {
      setReadinessErr('Could not reach the server.');
    }
  };

  const doPublish = async () => {
    if (!termId || busy || !confirmPublish) return;
    setBusy(true);
    setBanner(null);
    try {
      const suffix = allowPartial ? '&allow_partial=true' : '';
      const r = await authFetch(`${API}/api/secondary/results/publish?term_id=${termId}${suffix}`, { method: 'POST' });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'Publishing failed.' });
        return;
      }
      setBanner({ kind: 'ok', text: d.message || 'Published.' });
      setPublishOpen(false);
      await loadTerms();
      await load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (!termId || busy || !readiness?.published) return;
    if (!window.confirm(
      `Withdraw the published results for ${currentTerm?.session}, Term ${currentTerm?.term_number}? ` +
      'Parents will no longer see them. Marks and remarks are kept, and you can republish when corrected.')) return;
    setBusy(true);
    setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/results/unpublish?term_id=${termId}`, { method: 'POST' });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'The results could not be withdrawn.' });
        return;
      }
      setBanner({ kind: 'ok', text: d.message || 'Results withdrawn.' });
      setPublishOpen(false);
      await loadTerms();
      await load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally {
      setBusy(false);
    }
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
      source: row.attendance?.source || '',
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
          ...(sendForm.source === 'register' ? {} : {
            attendance: { days_present: sendForm.present, days_absent: sendForm.absent },
          }),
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
        const realFail = (d.failed || []).filter((f) => f.reason !== 'no guardian email on file');
        const parts = [`${d.sent} emailed`,
          d.skipped_no_email ? `${d.skipped_no_email} skipped (no guardian email)` : '',
          realFail.length ? `${realFail.length} failed: ${realFail[0].reason}` : '']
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
      source: r.attendance?.source || '',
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
          ...(remarkForm.source === 'register' ? {} : {
            attendance: { days_present: remarkForm.present, days_absent: remarkForm.absent },
          }),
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

  /* ---- AI pre-publish review ---------------------------------------------
     Read-only: the agent inspects readiness, missing marks and anomalies and
     returns a checklist. Nothing it says writes to the database. */
  const runReview = async () => {
    if (!termId || reviewBusy) return;
    setReviewBusy(true);
    setReviewErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/ai/results/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term_id: termId }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setReviewErr(d?.detail || 'The AI review could not be completed.');
        return;
      }
      setReview(d);
    } catch {
      setReviewErr('Could not reach the server.');
    } finally { setReviewBusy(false); }
  };

  /* ---- AI remark drafting ------------------------------------------------
     The agent proposes, the administrator edits and applies. Applying goes
     through the same PUT /results/remarks endpoint as typing by hand, so
     permissions, validation and the audit trail stay exactly as they are. */
  const draftWithAi = async () => {
    if (!termId || aiBusy) return;
    if (!classId) {
      setBanner({ kind: 'err', text: 'Choose a class arm first — remarks are drafted one arm at a time.' });
      return;
    }
    setAiBusy(true);
    setAiFailures([]);
    try {
      const r = await authFetch(`${API}/api/secondary/ai/remarks/draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term_id: termId, class_id: classId }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'The AI draft could not be prepared.' });
        return;
      }
      setAiRows((d.remarks || []).map((row) => ({
        ...row,
        // never pre-select a student whose card already carries a remark:
        // an administrator has to opt in to replacing a colleague's words
        include: !row.has_existing_teacher_remark && !row.has_existing_principal_remark,
        teacher: row.teacher_remark || '',
        principal: row.principal_remark || '',
      })));
      setAiMeta({ model: d.model, usage: d.usage, className: d.class_name, termLabel: d.term_label });
      setAiOpen(true);
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setAiBusy(false); }
  };

  const updateAiRow = (studentId, patch) => {
    setAiRows((rows) => rows.map((row) => (row.student_id === studentId ? { ...row, ...patch } : row)));
  };

  const applyAiDrafts = async () => {
    const chosen = aiRows.filter((row) => row.include && (row.teacher.trim() || row.principal.trim()));
    if (!chosen.length || aiApplying) return;
    setAiApplying({ done: 0, total: chosen.length });
    setAiFailures([]);
    const queue = [...chosen];
    const failures = [];
    let done = 0;
    const worker = async () => {
      while (queue.length) {
        const row = queue.shift();
        try {
          const r = await authFetch(`${API}/api/secondary/results/remarks`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              term_id: termId,
              student_id: row.student_id,
              ...(row.teacher.trim() ? { teacher_remark: row.teacher.trim() } : {}),
              ...(row.principal.trim() ? { principal_remark: row.principal.trim() } : {}),
            }),
          });
          if (!r.ok) {
            const d = await r.json().catch(() => null);
            failures.push({ name: row.name, reason: d?.detail || `HTTP ${r.status}` });
          }
        } catch {
          failures.push({ name: row.name, reason: 'network error' });
        }
        done += 1;
        setAiApplying({ done, total: chosen.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, chosen.length) }, worker));
    setAiApplying(null);
    if (failures.length === 0) {
      setAiOpen(false);
      setAiRows([]);
      setBanner({
        kind: 'ok',
        text: `${chosen.length} remark${chosen.length === 1 ? '' : 's'} applied — republish to refresh the printed cards.`,
      });
      await load();
    } else {
      setAiFailures(failures);
      setBanner({ kind: 'err', text: `${failures.length} of ${chosen.length} remarks could not be applied.` });
    }
  };

  const staffPdf = async (studentId, termId, filename) => {
    // PDFs need the Authorization header — a plain <a href> would ride with
    // no token and be refused by the auth gate. Fetch to a blob, then save it.
    const r = await authFetch(`${API}/api/secondary/results/student/${studentId}/report-card.pdf?term_id=${termId}`);
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      setBanner({ kind: 'err', text: d?.detail || "The report card could not be opened." });
      return;
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = url; a.download = filename || 'report-card.pdf'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const pdfFilename = (r) => `${String(r.name).replace(/[^A-Za-z0-9]+/g, '_')}_report-card.pdf`;

  // Broadsheet: one row per student, one column per subject (subject total,
  // grade underneath), grouped by class arm. Built from the published snapshot.
  const broadsheet = useMemo(() => {
    if (!results?.results?.length) return null;
    const subjectNames = [...new Set(
      results.results.flatMap((r) => (r.subject_results || []).map((x) => x.subject).filter(Boolean)),
    )].sort((a, b) => a.localeCompare(b));
    const groups = new Map();
    for (const r of results.results) {
      if (!groups.has(r.class)) groups.set(r.class, []);
      groups.get(r.class).push(r);
    }
    return { subjectNames, groups: [...groups.entries()] };
  }, [results]);

  const printBroadsheet = () => {
    if (!broadsheet) return;
    // A4 landscape only for this sheet; removed after the print dialog closes.
    const style = document.createElement('style');
    style.textContent = '@page { size: A4 landscape; margin: 10mm; }';
    document.head.appendChild(style);
    window.print();
    setTimeout(() => style.remove(), 2000);
  };

  // One ZIP, one download: browsers block a burst of sequential file saves,
  // and one failed card used to stop the rest.
  const downloadAll = async () => {
    if (!results || dlProgress) return;
    const total = results.results.length;
    setDlProgress({ done: 0, total });
    try {
      const q = classId ? `&class_id=${classId}` : '';
      const res = await authFetch(
        `${API}/api/secondary/results/term/${termId}/report-cards.zip?_=${Date.now()}${q}`);
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'The report card bundle could not be prepared.' });
        return;
      }
      const blob = await res.blob();
      const saved = Number(res.headers.get('X-Report-Cards') || total);
      const failed = Number(res.headers.get('X-Failed-Cards') || 0);
      const stamp = `${currentTerm?.session || 'report-cards'}-term-${currentTerm?.term_number || ''}`
        .replace(/[^A-Za-z0-9-]+/g, '-');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `report-cards-${stamp}.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setBanner(failed
        ? { kind: 'err', text: `${saved} of ${total} report cards were bundled — ${failed} could not be generated.` }
        : { kind: 'ok', text: `${saved} report cards downloaded as one ZIP file.` });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server — no bundle was downloaded.' });
    } finally {
      setDlProgress(null);
    }
  };

  const exportResults = async () => {
    try {
      const r = await authFetch(`${API}/api/secondary/exports/results.csv?term_id=${termId}`);
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'The results export could not be prepared.' });
        return;
      }
      const blob = await r.blob();
      const stamp = `${currentTerm?.session || 'results'}-term-${currentTerm?.term_number || ''}`
        .replace(/[^A-Za-z0-9-]+/g, '-');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `results-${stamp}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setBanner({ kind: 'ok', text: 'Results exported — open the CSV in Excel.' });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    }
  };

  const classData = classes.map((c) => ({ value: String(c.id), label: c.display_name }));
  const termData = terms.map((t) => ({
    value: String(t.id),
    label: `${t.session} · Term ${t.term_number}${t.result_published ? ' · published' : ''}`,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Results · Publishing"
        title="Report Cards"
        subtitle="Publish the term once the exam officer approves every batch — then print the branded report cards."
        actions={isAdmin && currentTerm && (
          <Button
            icon={currentTerm.result_published ? RefreshCw : Award}
            onClick={openPublish}
            disabled={busy}
            loading={busy && publishOpen}
          >
            {currentTerm.result_published ? 'Republish' : 'Publish'} {currentTerm.session}, Term {currentTerm.term_number}
          </Button>
        )}
      />

      <div className={styles.selectors}>
        <Select
          aria-label="Class arm"
          placeholder="All class arms"
          data={classData}
          value={classId ? String(classId) : null}
          onChange={(value) => setClassId(value ?? '')}
        />
        <Select
          aria-label="Term"
          placeholder="Term…"
          data={termData}
          value={termId ? String(termId) : null}
          onChange={(value) => setTermId(value ?? '')}
        />
      </div>

      {/* official signatures — admins only */}
      {isAdmin && (
        <Paper withBorder p="lg" mb="lg">
          <div className={styles.sigHead}>
            <div>
              <h3 className={styles.sigTitle}>Official signatures</h3>
              <p className={styles.sigHint}>PNG with a transparent background works best — these print above every signature line on published report cards.</p>
            </div>
            <div className={styles.sigActions}>
              <Button
                icon={Mail}
                onClick={() => setNotify('email')}
                disabled={emailBusy || !results || !results.results.length}
                loading={emailBusy === 'all'}
              >
                Email all guardians{results?.results?.length ? ` (${results.results.length})` : ''}
              </Button>
              <Button
                variant="ghost"
                icon={MessageSquareText}
                onClick={() => setNotify('sms')}
                disabled={smsBusy || !results || !results.results.length}
                loading={smsBusy === 'all'}
              >
                SMS all parents{results?.results?.length ? ` (${results.results.length})` : ''}
              </Button>
            </div>
          </div>
          <div className={styles.sigGrid}>
            {[['class_teacher', 'Class teacher signature'], ['principal', 'Principal signature']].map(([kind, label]) => (
              <div key={kind} className={styles.sigCard}>
                <div className={styles.sigPreview}>
                  {signatures[kind] ? (
                    <SignatureImage kind={kind} tick={photoTick} alt={label} className={styles.sigImg} />
                  ) : (
                    <span className={styles.sigEmpty}>empty</span>
                  )}
                </div>
                <div className={styles.sigBody}>
                  <div className={styles.sigLabel}>{label}</div>
                  <div className={styles.sigRow}>
                    <label className={`${styles.upload} ${sigBusy === kind ? styles.uploadBusy : ''}`}>
                      {sigBusy === kind ? <Loader2 size={13} className={styles.spin} /> : <Upload size={13} />} Upload
                      <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden disabled={sigBusy === kind}
                        onChange={(e) => uploadSignature(kind, e)} />
                    </label>
                    {signatures[kind] && (
                      <button type="button" onClick={() => removeSignature(kind)} className={styles.removeLink}>Remove</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Paper>
      )}

      {banner && (
        <Alert
          color={banner.kind === 'ok' ? 'green' : 'red'}
          variant="light"
          radius="md"
          mb="md"
          icon={banner.kind === 'ok' ? <CircleCheck size={14} /> : <AlertTriangle size={14} />}
        >
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <Text component="span" size="sm" style={{ flex: 1 }}>{banner.text}</Text>
            <button type="button" onClick={() => setBanner(null)} className={styles.dismiss}>dismiss</button>
          </Group>
        </Alert>
      )}

      {loading ? <Spinner label="Checking publication…" /> : loadError ? (
        <Alert color="red" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
          <Group justify="space-between" gap="md" align="center">
            <Text size="sm">{loadError}</Text>
            <Button onClick={load}>Try again</Button>
          </Group>
        </Alert>
      ) : !results || results.results.length === 0 ? (
        <EmptyState
          icon={Award}
          title={currentTerm?.result_published ? 'No published results in this class arm' : 'This term is not published yet'}
          hint={isAdmin
            ? 'The Publish button appears when the term is chosen. Every submitted batch must be approved by the exam officer first.'
            : 'Publishing is done by the school administrator after the exam officer approves all batches.'}
        />
      ) : (
        <div className="doc-sheet">
          <div className={styles.sheetHead}>
            <CircleCheck size={14} className={styles.checkIcon} />
            <span className={styles.publishedLabel}>Published</span>
            <span className={styles.meta}>{new Date(results.published_at).toLocaleString('en-GB')}</span>
            {aiStatus?.configured ? (
              <button type="button" onClick={draftWithAi} disabled={aiBusy}
                title="Draft this class arm's remarks from its published results"
                className={`${styles.printAll} ${styles.aiButton}`}>
                <Sparkles size={14} />
                {aiBusy ? 'Drafting remarks…' : 'Draft remarks with AI'}
              </button>
            ) : aiStatus ? (
              <span className={styles.aiOff} title="Ask JasadPlus to enable AI drafting for this school.">
                AI drafting not enabled
              </span>
            ) : null}
            <button type="button" onClick={exportResults} className={styles.printAll}>
              <FileDown size={14} /> Export results CSV
            </button>
            <button type="button" onClick={() => setBroadOpen(true)} className={styles.printAll}>
              <ListChecks size={14} /> Print class broadsheet
            </button>
            <button type="button" onClick={downloadAll} disabled={!!dlProgress} className={styles.printAll}>
              <Printer size={14} />
              {dlProgress
                ? <>Preparing ZIP…</>
                : <>Download all report cards ({results.results.length})</>}
            </button>
          </div>
          <div className={styles.scroll}>
            <table className={`ledger ${styles.grid}`}>
              <thead>
                <tr>
                  <th>Pos</th>
                  <th>Student</th>
                  <th>Admission №</th>
                  <th>Class arm</th>
                  <th className={styles.num}>Total</th>
                  <th className={styles.num}>Average</th>
                  <th>Verdict</th>
                  <th className={styles.num}>Report card</th>
                </tr>
              </thead>
              <tbody>
                {results.results.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className={`${styles.position} ${r.position === 1 ? styles.positionFirst : ''}`}>
                        {r.position}
                      </span>
                    </td>
                    <td className={styles.student}>{r.name}</td>
                    <td className={styles.mono}>{r.admission_number}</td>
                    <td className={styles.nowrap}>{r.class}</td>
                    <td className={styles.num}>{r.total_mark?.toFixed(1) ?? '—'}</td>
                    <td className={`${styles.num} ${styles.strong}`}>{r.average != null ? `${r.average}%` : '—'}</td>
                    <td className={styles.nowrap}>
                      {r.promotion_verdict
                        ? <span className={styles.verdict}>{VERDICT_LABELS[r.promotion_verdict]}</span>
                        : <span className={styles.meta}>—</span>}
                    </td>
                    <td>
                      <span className={styles.rowActions}>
                        <button type="button" onClick={() => openRemarks(r)} title="Remarks & attendance"
                          className={styles.rowAction}>
                          <MessageSquareText size={14} /> Remarks
                        </button>
                        <button type="button" onClick={() => openSend(r)} title="Prepare & email to guardian"
                          className={styles.rowAction}>
                          <Mail size={14} /> Send
                        </button>
                        <button type="button" onClick={() => staffPdf(r.student_id, termId, pdfFilename(r))}
                          className={`${styles.rowAction} ${styles.rowActionAccent}`}>
                          <FileDown size={14} /> PDF
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.sheetFoot}>
            {results.results.length} students{results.results[0]?.position_scope ? ` · positions by ${results.results[0].position_scope === 'arm' ? 'class arm' : 'level cohort'}` : ''}
          </div>
        </div>
      )}

      {/* ---------- bulk message confirmation ---------- */}
      <Modal
        open={!!notify}
        onClose={() => setNotify(null)}
        title={notify === 'sms' ? 'Send SMS to parents' : 'Email report cards to guardians'}
      >
        <div className={styles.publishBody}>
          <Alert color="yellow" variant="light" radius="md"
            icon={notify === 'sms' ? <MessageSquareText size={16} /> : <Mail size={16} />}>
            <Text size="sm">
              {notify === 'sms'
                ? `This sends one SMS to each of the ${results?.results?.length || 0} guardians in this result set. Network charges apply.`
                : `This emails the report card to each of the ${results?.results?.length || 0} guardians in this result set.`}
            </Text>
          </Alert>
          <Text size="xs" c="dimmed">
            Guardians without a {notify === 'sms' ? 'phone number' : 'email address'} on file are
            skipped; the result banner lists how many were sent and skipped.
          </Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="ghost" onClick={() => setNotify(null)}>Cancel</Button>
            <Button
              icon={notify === 'sms' ? MessageSquareText : Mail}
              onClick={() => {
                const kind = notify;
                setNotify(null);
                if (kind === 'sms') smsAll(); else emailAll();
              }}
            >
              Send {notify === 'sms' ? 'SMS' : 'emails'}
            </Button>
          </Group>
        </div>
      </Modal>

      {/* ---------- publish / republish checklist ---------- */}
      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        wide
        title={currentTerm
          ? `${currentTerm.result_published ? 'Republish' : 'Publish'} ${currentTerm.session}, Term ${currentTerm.term_number}`
          : 'Publish results'}
      >
        {readinessErr ? (
          <Alert color="red" variant="light" radius="md">{readinessErr}</Alert>
        ) : !readiness ? (
          <Spinner label="Checking the term…" />
        ) : (
          <div className={styles.publishBody}>
            <div className={styles.checkList}>
              {[
                ['Approved batches', readiness.approved, readiness.approved > 0],
                ['Not yet approved', readiness.stuck, readiness.stuck === 0],
                ['Draft / no marks yet', readiness.drafts + readiness.not_started,
                  readiness.drafts + readiness.not_started === 0],
                ['Students in the session', readiness.students, true],
              ].map(([label, value, ok]) => (
                <div key={label} className={styles.checkRow}>
                  {ok ? <CircleCheck size={15} className={styles.checkOk} />
                    : <AlertTriangle size={15} className={styles.checkWarn} />}
                  <span>{label}</span>
                  <b>{value}</b>
                </div>
              ))}
            </div>

            {aiStatus?.configured && (
              <div className={styles.reviewBlock}>
                <Group justify="space-between" gap="sm" align="center">
                  <div>
                    <span className={styles.reviewBlockTitle}>
                      <Sparkles size={14} /> Pre-publish check
                    </span>
                    <p className={styles.reviewBlockHint}>
                      The agent reads this term's batches, missing marks and recent edits, then
                      returns a checklist. Advisory only — it cannot change marks.
                    </p>
                  </div>
                  <Button variant="ghost" icon={Sparkles} onClick={runReview} loading={reviewBusy}>
                    {review ? 'Re-run review' : 'Review with AI'}
                  </Button>
                </Group>

                {reviewErr && (
                  <Alert color="red" variant="light" radius="md">{reviewErr}</Alert>
                )}

                {review && (
                  <div className={`${styles.reviewPanel} ${styles[`review_${review.verdict}`] || ''}`}>
                    <div className={styles.reviewHead}>
                      <span className={styles.reviewVerdict}>
                        {REVIEW_VERDICT_LABELS[review.verdict] || review.verdict}
                      </span>
                      <span className={styles.reviewModel}>checked by {review.model}</span>
                    </div>
                    <p className={styles.reviewSummary}>{review.summary}</p>
                    {review.findings?.length > 0 && (
                      <ul className={styles.reviewFindings}>
                        {review.findings.map((f, i) => (
                          <li key={`${f.title}-${i}`}
                            className={`${styles.reviewFinding} ${styles[`sev_${f.severity}`] || ''}`}>
                            <div className={styles.reviewFindingHead}>
                              <span className={`${styles.sevBadge} ${styles[`sevBadge_${f.severity}`] || ''}`}>
                                {f.severity}
                              </span>
                              <b>{f.title}</b>
                            </div>
                            <p>{f.detail}</p>
                            {f.action && <p className={styles.reviewAction}>{f.action}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            {readiness.ready ? (
              <Alert color="green" variant="light" radius="md" icon={<ListChecks size={16} />}>
                Every offered subject in every enrolled class arm is approved. The term is ready to
                {readiness.published ? ' republish.' : ' publish.'}
              </Alert>
            ) : (
              <>
                <Alert color="yellow" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
                  Some offered subjects are not approved. Publishing now would leave them off the
                  report cards.
                </Alert>
                <div className={styles.batchList}>
                  {readiness.batches.filter((b) => b.status !== 'approved').map((b) => (
                    <div key={b.class_subject_id} className={styles.batchRow}>
                      <span className={styles.batchName}>{b.class} · {b.subject}</span>
                      <span className={styles.batchStatus}>{BATCH_STATUS[b.status] || b.status}</span>
                    </div>
                  ))}
                </div>
                <Checkbox
                  checked={allowPartial}
                  onChange={(e) => setAllowPartial(e.currentTarget.checked)}
                  label="Publish the approved subjects only (leave the rest off the cards)"
                  disabled={readiness.published}
                  description={readiness.published
                    ? 'Already published — finish the outstanding batches instead of dropping them.'
                    : undefined}
                />
              </>
            )}

            {readiness.published && (
              <Text size="xs" c="dimmed">
                Republishing recalculates marks and positions, keeps every remark and the attendance
                already on the card, and refreshes the PDFs parents download.
              </Text>
            )}

            <Checkbox
              checked={confirmPublish}
              onChange={(e) => setConfirmPublish(e.currentTarget.checked)}
              label={readiness.published
                ? 'I have checked the changes and want to refresh the published cards'
                : 'I have checked the marks, remarks and attendance for this term'}
            />

            <div className={styles.publishActions}>
              <div>
                {readiness.published && (
                  <Button variant="danger" onClick={withdraw} disabled={busy}>
                    Withdraw results
                  </Button>
                )}
              </div>
              <Group gap="sm">
                <Button variant="ghost" onClick={() => setPublishOpen(false)}>Cancel</Button>
                <Button
                  icon={readiness.published ? RefreshCw : Award}
                  onClick={doPublish}
                  loading={busy}
                  disabled={!confirmPublish || readiness.approved === 0
                    || (!readiness.ready && !allowPartial) || busy}
                >
                  {readiness.published ? 'Republish results' : 'Publish results'}
                </Button>
              </Group>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- remarks + attendance modal ---------- */}
      <Modal open={!!remarkRow} onClose={() => setRemarkRow(null)} title={`Remarks — ${remarkRow?.name || ''}`}>
        <form onSubmit={saveRemarks}>
          <Stack gap="md">
            <div>
              <label className={styles.fieldLabel} htmlFor="remark-teacher">Class teacher's remark</label>
              <textarea id="remark-teacher" rows={2} className={styles.textarea} value={remarkForm.teacher}
                onChange={(e) => setRemarkForm({ ...remarkForm, teacher: e.target.value })}
                placeholder="e.g. A brilliant term — keep the momentum in mathematics." />
            </div>
            <div>
              <label className={styles.fieldLabel} htmlFor="remark-principal">Principal's remark</label>
              <textarea id="remark-principal" rows={2} className={styles.textarea} value={remarkForm.principal}
                onChange={(e) => setRemarkForm({ ...remarkForm, principal: e.target.value })}
                placeholder="e.g. Keep it up." />
            </div>
            {remarkForm.source === 'register' ? (
              <Alert color="gray" variant="light" radius="md" p="sm">
                <Text size="sm">
                  Attendance comes from the daily register: <b>{remarkForm.present}</b> present,
                  {' '}<b>{remarkForm.absent}</b> absent. Edit the register to change these totals —
                  the report card always uses the register once it has entries.
                </Text>
              </Alert>
            ) : (
              <div className={styles.fieldRow}>
                <div>
                  <label className={styles.fieldLabel} htmlFor="remark-present">Days present</label>
                  <input id="remark-present" inputMode="numeric" className={styles.input} value={remarkForm.present}
                    onChange={(e) => setRemarkForm({ ...remarkForm, present: e.target.value.replace(/[^\d]/g, '') })} />
                </div>
                <div>
                  <label className={styles.fieldLabel} htmlFor="remark-absent">Days absent</label>
                  <input id="remark-absent" inputMode="numeric" className={styles.input} value={remarkForm.absent}
                    onChange={(e) => setRemarkForm({ ...remarkForm, absent: e.target.value.replace(/[^\d]/g, '') })} />
                </div>
              </div>
            )}
            <Group justify="flex-end" gap="sm">
              <Button type="button" variant="ghost" onClick={() => setRemarkRow(null)}>Cancel</Button>
              <Button type="submit" disabled={remarkBusy || (!remarkForm.teacher.trim() && !remarkForm.principal.trim() && remarkForm.present === '' && remarkForm.absent === '')}>
                Save remarks
              </Button>
            </Group>
            <p className={styles.hintSmall}>
              After saving, press <b>Republish</b> (top right) to refresh the printed cards —
              republishing keeps every remark and attendance figure, and never changes marks.
            </p>
          </Stack>
        </form>
      </Modal>

      {/* ---------- AI remark drafts (proposal → human approval) ---------- */}
      <Modal
        open={aiOpen}
        onClose={() => { if (!aiApplying) setAiOpen(false); }}
        title={`Draft remarks — ${aiMeta?.className || ''}`}
        wide
      >
        <Stack gap="md">
          <Alert color="blue" variant="light" radius="md" icon={<Sparkles size={16} />}>
            <Text size="sm">
              These are <b>drafts for your review</b> — nothing is saved until you press Apply.
              Students who already have a remark are left unticked, so applying never replaces a
              colleague's wording unless you choose to include it.
            </Text>
          </Alert>

          {aiMeta && (
            <Text size="xs" c="dimmed">
              {aiMeta.termLabel} · {aiRows.length} students · generated by {aiMeta.model}
              {aiMeta.usage ? ` · ${(aiMeta.usage.input_tokens || 0) + (aiMeta.usage.output_tokens || 0)} tokens` : ''}
            </Text>
          )}

          {aiFailures.length > 0 && (
            <Alert color="red" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
              <Text size="sm" mb={4}>{aiFailures.length} remark(s) were not saved:</Text>
              <Text size="xs" component="ul" style={{ margin: 0, paddingLeft: 18 }}>
                {aiFailures.slice(0, 6).map((f) => (
                  <li key={f.name}>{f.name} — {f.reason}</li>
                ))}
              </Text>
            </Alert>
          )}

          <div className={styles.aiList}>
            {aiRows.map((row) => (
              <div key={row.student_id} className={`${styles.aiRow} ${row.include ? '' : styles.aiRowMuted}`}>
                <div className={styles.aiRowHead}>
                  <Checkbox
                    size="xs"
                    checked={row.include}
                    onChange={(e) => updateAiRow(row.student_id, { include: e.currentTarget.checked })}
                    aria-label={`Include ${row.name}`}
                  />
                  <div className={styles.aiWho}>
                    <span className={styles.aiName}>{row.name}</span>
                    <span className={styles.aiMeta}>
                      {row.admission_number}
                      {row.average != null ? ` · average ${row.average}%` : ''}
                      {row.position != null ? ` · position ${row.position}` : ''}
                    </span>
                  </div>
                  {(row.has_existing_teacher_remark || row.has_existing_principal_remark) && (
                    <span className={styles.aiBadge}>already has a remark</span>
                  )}
                </div>

                <div className={styles.aiField}>
                  <label className={styles.fieldLabel} htmlFor={`ai-teacher-${row.student_id}`}>
                    Class teacher's remark
                  </label>
                  <textarea
                    id={`ai-teacher-${row.student_id}`}
                    rows={2}
                    maxLength={300}
                    className={styles.textarea}
                    value={row.teacher}
                    disabled={!row.include}
                    onChange={(e) => updateAiRow(row.student_id, { teacher: e.target.value })}
                  />
                  <span className={styles.aiCount}>{row.teacher.length}/300</span>
                </div>

                <div className={styles.aiField}>
                  <label className={styles.fieldLabel} htmlFor={`ai-principal-${row.student_id}`}>
                    Principal's remark
                  </label>
                  <textarea
                    id={`ai-principal-${row.student_id}`}
                    rows={1}
                    maxLength={300}
                    className={styles.textarea}
                    value={row.principal}
                    disabled={!row.include}
                    onChange={(e) => updateAiRow(row.student_id, { principal: e.target.value })}
                  />
                  <span className={styles.aiCount}>{row.principal.length}/300</span>
                </div>

                {row.basis && (
                  <p className={styles.aiBasis}><b>Based on:</b> {row.basis}</p>
                )}
              </div>
            ))}
          </div>

          <Group justify="space-between" gap="sm" align="center">
            <Text size="xs" c="dimmed">
              {aiApplying
                ? `Applying ${aiApplying.done} of ${aiApplying.total}…`
                : `${aiRows.filter((r) => r.include).length} of ${aiRows.length} selected`}
            </Text>
            <Group gap="sm">
              <Button variant="ghost" onClick={() => setAiOpen(false)} disabled={!!aiApplying}>
                Cancel
              </Button>
              <Button
                onClick={applyAiDrafts}
                disabled={!!aiApplying || !aiRows.some((r) => r.include && (r.teacher.trim() || r.principal.trim()))}
              >
                {aiApplying
                  ? 'Applying…'
                  : `Apply ${aiRows.filter((r) => r.include && (r.teacher.trim() || r.principal.trim())).length} remark${
                    aiRows.filter((r) => r.include && (r.teacher.trim() || r.principal.trim())).length === 1 ? '' : 's'}`}
              </Button>
            </Group>
          </Group>

          <p className={styles.hintSmall}>
            Applying saves through the normal remarks endpoint — the same permissions, validation and
            audit trail as typing them by hand. Republish afterwards to refresh the printed cards.
          </p>
        </Stack>
      </Modal>

      {/* ---------- printable class broadsheet ---------- */}
      <Modal
        open={broadOpen}
        onClose={() => setBroadOpen(false)}
        wide
        title={`Class broadsheet — ${currentTerm?.session || ''}${currentTerm ? `, Term ${currentTerm.term_number}` : ''}`}
      >
        {broadsheet ? (
          <>
            <div className={styles.broadHint}>
              One row per student, one column per subject. The same figures as the published report cards —
              print in landscape or save as PDF.
            </div>
            <div className={`${styles.broadScroll} jp-print-sheet`}>
              {broadsheet.groups.map(([className, rows]) => (
                <section key={className} className={styles.broadSection}>
                  <h3 className={styles.broadTitle}>{className}</h3>
                  <p className={styles.broadMeta}>
                    {currentTerm?.session} · Term {currentTerm?.term_number} · {rows.length} students
                    {' · '}{broadsheet.subjectNames.length} subjects
                  </p>
                  <table className={styles.broadTable}>
                    <thead>
                      <tr>
                        <th>Pos</th>
                        <th>Student</th>
                        <th>Admission №</th>
                        {broadsheet.subjectNames.map((s) => <th key={s} className={styles.broadNum}>{s}</th>)}
                        <th className={styles.broadNum}>Total</th>
                        <th className={styles.broadNum}>Avg</th>
                        <th>Verdict</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const bySubject = Object.fromEntries(
                          (r.subject_results || []).map((x) => [x.subject, x]));
                        return (
                          <tr key={r.id}>
                            <td>{r.position ?? '—'}</td>
                            <td className={styles.broadName}>{r.name}</td>
                            <td className={styles.mono}>{r.admission_number}</td>
                            {broadsheet.subjectNames.map((s) => {
                              const cell = bySubject[s];
                              return (
                                <td key={s} className={styles.broadNum}>
                                  {cell?.total != null ? cell.total.toFixed(1) : '—'}
                                  {cell?.grade ? <span className={styles.broadGrade}>{cell.grade}</span> : null}
                                </td>
                              );
                            })}
                            <td className={`${styles.broadNum} ${styles.strong}`}>{r.total_mark?.toFixed(1) ?? '—'}</td>
                            <td className={styles.broadNum}>{r.average != null ? `${r.average}%` : '—'}</td>
                            <td className={styles.nowrap}>{VERDICT_LABELS[r.promotion_verdict] || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              ))}
            </div>
            <Group justify="flex-end" gap="sm" mt="md" className="jp-no-print">
              <Button variant="ghost" onClick={() => setBroadOpen(false)}>Close</Button>
              <Button icon={Printer} onClick={printBroadsheet}>Print broadsheet</Button>
            </Group>
          </>
        ) : <Spinner label="Preparing the broadsheet…" />}
      </Modal>

      {/* prepare & send: individual remarks before the email goes out */}
      <Modal open={!!sendRow} onClose={() => setSendRow(null)} title={`Prepare report card - ${sendRow?.name || ''}`}>
        <form onSubmit={sendPrepared}>
          <Stack gap="md">
            <p className={styles.hint}>
              These remarks are <b className={styles.hintStrong}>individual to {sendRow?.name}</b> - they print on the
              card under the signature lines. Everything else on the card is the same template.
            </p>
            <div>
              <label className={styles.fieldLabel} htmlFor="send-teacher">Class teacher's remark</label>
              <textarea id="send-teacher" rows={2} className={styles.textarea} value={sendForm.teacher}
                onChange={(e) => setSendForm({ ...sendForm, teacher: e.target.value })}
                placeholder="e.g. An outstanding term - keep the consistency next session." />
            </div>
            <div>
              <label className={styles.fieldLabel} htmlFor="send-principal">Principal's remark</label>
              <textarea id="send-principal" rows={2} className={styles.textarea} value={sendForm.principal}
                onChange={(e) => setSendForm({ ...sendForm, principal: e.target.value })}
                placeholder="e.g. Keep it up." />
            </div>
            {sendForm.source === 'register' ? (
              <Alert color="gray" variant="light" radius="md" p="sm">
                <Text size="sm">
                  Attendance comes from the daily register: <b>{sendForm.present}</b> present,
                  {' '}<b>{sendForm.absent}</b> absent. The card will use the register automatically.
                </Text>
              </Alert>
            ) : (
              <div className={styles.fieldRow}>
                <div>
                  <label className={styles.fieldLabel} htmlFor="send-present">Days present</label>
                  <input id="send-present" inputMode="numeric" className={styles.input} value={sendForm.present}
                    onChange={(e) => setSendForm({ ...sendForm, present: e.target.value.replace(/[^\d]/g, '') })} />
                </div>
                <div>
                  <label className={styles.fieldLabel} htmlFor="send-absent">Days absent</label>
                  <input id="send-absent" inputMode="numeric" className={styles.input} value={sendForm.absent}
                    onChange={(e) => setSendForm({ ...sendForm, absent: e.target.value.replace(/[^\d]/g, '') })} />
                </div>
              </div>
            )}
            <Group justify="flex-end" gap="sm">
              <Button type="button" variant="ghost" onClick={() => setSendRow(null)}>Cancel</Button>
              <Button type="submit" icon={Mail} disabled={sendBusy} loading={sendBusy}>
                Save &amp; send to guardian
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </div>
  );
}
