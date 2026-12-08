import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ClipboardCheck, Loader2, PlayCircle, RotateCcw, ThumbsUp, Lock, Undo2 } from 'lucide-react';
import { PageHeader, Button, EmptyState, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const TABS = ['submitted', 'under_review', 'approved', 'returned'];
const TAB_LABELS = { submitted: 'Waiting for review', under_review: 'Under review', approved: 'Approved', returned: 'Returned' };

const STATUS_STYLE = {
  submitted: { borderColor: '#dfe4ee', bg: '#eaf2fb', fg: '#24467f' },
  under_review: { borderColor: '#f0d9a8', bg: '#fdf6e7', fg: '#6b5518' },
  approved: { borderColor: '#bfe3cd', bg: '#edf9f1', fg: '#17603c' },
  returned: { borderColor: '#f5c6c4', bg: '#fdecec', fg: '#a4241e' },
};

/**
 * Review & batch management — the exam officer's desk: start reviews, return
 * for correction with a note, approve. Publishing arrives with the report
 * cards; until then approved batches wait.
 */
export default function ReviewPage({ myRole }) {
  const isOfficer = myRole === 'ExamOfficer' || myRole === 'SchoolAdmin';
  const [subs, setSubs] = useState([]);
  const [tab, setTab] = useState('submitted');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [banner, setBanner] = useState(null);
  const [returning, setReturning] = useState(null); // submission for the return modal
  const [comment, setComment] = useState('');

  const load = useCallback(async (t = tab) => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/score-submissions?status=${t}`);
      if (r.ok) setSubs(await r.json());
    } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(tab); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (id, action, body = null) => {
    setBusy(id + action);
    try {
      const r = await authFetch(`${API}/api/secondary/score-submissions/${id}/${action}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'The action failed.' });
      else setBanner({ kind: 'ok', text: d.status === 'under_review' ? 'Review started.' : `Marked ${String(d.status).replace('_', ' ')}.` });
      load(tab);
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(null); }
  };

  const submitReturn = (e) => {
    e.preventDefault();
    if (!returning || busy) return;
    act(returning.id, 'return', { comment });
    setReturning(null);
    setComment('');
  };

  if (!isOfficer) {
    return (
      <div>
        <PageHeader eyebrow="Results · Review" title="Review & Publishing" />
        <EmptyState icon={ClipboardCheck} title="Exam officers only"
          hint="Ask your school administrator to grant review permissions — teachers hand batches in from Score Entry." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Results · Review"
        title="Review & Publishing"
        subtitle="Start reviews on submitted batches, return them with a note, or approve them. Approved batches are ready to publish under Report Cards."
      />

      {banner && (
        <div className="mb-5 rounded-xl border px-4 py-3 text-[13px] flex items-start gap-2"
          style={banner.kind === 'ok'
            ? { borderColor: '#bfe3cd', background: '#edf9f1', color: '#17603c' }
            : { borderColor: '#f5c6c4', background: '#fdecec', color: '#a4241e' }}>
          <span className="flex-1">{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-[12px] underline shrink-0 opacity-70 hover:opacity-100">dismiss</button>
        </div>
      )}

      {/* status tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-[12.5px] font-semibold border transition-colors ${
              tab === t ? 'text-white' : 'bg-white text-mute border-line hover:text-ink hover:border-ink/20'}`}
            style={tab === t ? { background: '#101e38', borderColor: '#101e38' } : null}>
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {loading ? <Spinner label="Loading submissions…" /> : subs.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={`Nothing ${TAB_LABELS[tab].toLowerCase()}`}
          hint="Teachers hand in batches from Score Entry — they show up here." />
      ) : (
        <div className="space-y-3">
          {subs.map((s, i) => (
            <motion.div key={s.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i * 0.04, 0.4) }}
              className="doc-sheet rounded-xl border border-line p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-mono uppercase tracking-wide"
                  style={{ borderColor: STATUS_STYLE[s.status]?.borderColor, background: STATUS_STYLE[s.status]?.bg, color: STATUS_STYLE[s.status]?.fg }}>
                  <Lock size={11} /> {String(s.status).replace('_', ' ')}
                </span>
                <span className="font-medium text-ink text-[14px]">{s.subject}</span>
                <span className="text-[13px] text-mute">{s.class} · Term {s.term} · {s.session}</span>
                <span className="text-[12px] text-mute ml-auto font-mono">{s.marks}/{s.students} marks</span>
              </div>
              <div className="mt-2 text-[12px] text-mute">
                Entered by {s.entered_by}
                {s.reviewed_by && <> · reviewed by <b>{s.reviewed_by}</b></>}
                {s.comment && <> · <b>{s.comment}</b></>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {s.status === 'submitted' && (
                  <Button icon={PlayCircle} onClick={() => act(s.id, 'start-review')} disabled={busy === s.id + 'start-review'}>
                    {busy === s.id + 'start-review' ? <Loader2 size={16} className="animate-spin" /> : null} Start review
                  </Button>
                )}
                {s.status === 'under_review' && (
                  <>
                    <Button icon={ThumbsUp} onClick={() => act(s.id, 'approve')} disabled={busy === s.id + 'approve'}>
                      {busy === s.id + 'approve' ? <Loader2 size={16} className="animate-spin" /> : null} Approve
                    </Button>
                    <Button variant="ghost" icon={RotateCcw} onClick={() => { setReturning(s); setComment(''); }}>Return with note</Button>
                  </>
                )}
                {(s.status === 'approved' || s.status === 'under_review') && (
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-mute cursor-default" title="Publishing arrives with report cards">
                    <Undo2 size={13} /> Return also available
                  </span>
                )}
                {s.status === 'approved' && (
                  <span className="inline-flex items-center text-[12px] font-medium" style={{ color: '#17603c' }}>
                    Approved — ready to publish
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* return modal */}
      <Modal open={!!returning} onClose={() => setReturning(null)} title={`Return ${returning?.subject || ''} for correction`}>
        <form onSubmit={submitReturn} className="space-y-4">
          <p className="text-[13px] text-mute">
            The batch goes back to the teacher as a correctable draft. Tell them what to fix.
          </p>
          <textarea autoFocus rows={3} className="field" placeholder="e.g. Check the Third CA marks for the last five students…"
            value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="ghost" onClick={() => setReturning(null)}>Cancel</Button>
            <Button type="submit" disabled={comment.trim().length < 3 || busy === returning?.id + 'return'}>
              <RotateCcw size={16} /> Return with note
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
