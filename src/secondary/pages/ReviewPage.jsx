import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Alert, Group, Paper, Stack, Table, Text,
} from '@mantine/core';
import {
  IconClipboardCheck as ClipboardCheck,
  IconCirclePlay as PlayCircle,
  IconRotate as RotateCcw,
  IconThumbUp as ThumbsUp,
  IconLock as Lock,
  IconEye as Eye,
  IconAlertTriangle as AlertTriangle,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import classes from './ReviewPage.module.css';

const TABS = ['submitted', 'under_review', 'approved', 'returned'];
const TAB_LABELS = { submitted: 'Waiting for review', under_review: 'Under review', approved: 'Approved', returned: 'Returned' };

const STATUS_TONE = {
  submitted: classes.toneInfo,
  under_review: classes.toneWarning,
  approved: classes.toneSuccess,
  returned: classes.toneDanger,
};

/**
 * Review & batch management — the exam officer's desk: start reviews, return
 * for correction with a note, approve. Publishing arrives with the report
 * cards; until then approved batches wait.
 */
export default function ReviewPage({ myRole }) {
  const isOfficer = myRole === 'ExamOfficer' || myRole === 'SchoolAdmin';
  const reduce = useReducedMotion();
  const [subs, setSubs] = useState([]);
  const [tab, setTab] = useState('submitted');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [banner, setBanner] = useState(null);
  const [returning, setReturning] = useState(null); // submission for the return modal
  const [comment, setComment] = useState('');
  const [approving, setApproving] = useState(null); // missing-marks confirmation
  // read-only marks drawer — an officer must see the grid before approving it
  const [viewing, setViewing] = useState(null); // { submission, grid, loading, error }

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

  const openMarks = async (s) => {
    setViewing({ submission: s, grid: null, loading: true, error: '' });
    try {
      const r = await authFetch(
        `${API}/api/secondary/scores?class_subject_id=${s.class_subject_id}&term_id=${s.term_id}`);
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setViewing({ submission: s, grid: null, loading: false,
          error: d?.detail || 'The marks could not be loaded.' });
        return;
      }
      setViewing({ submission: s, grid: d, loading: false, error: '' });
    } catch {
      setViewing({ submission: s, grid: null, loading: false, error: 'Could not reach the server.' });
    }
  };

  // Approval is the gate to publishing, so blanks are surfaced first: a batch
  // approved with missing marks silently leaves them off every report card.
  const missingOf = (s) => {
    const marks = Number(s?.marks) || 0;
    const expected = (Number(s?.students) || 0) * Math.max(1, Number(s?.components) || 1);
    return Math.max(0, expected - marks);
  };
  const incompleteOf = (s) => Math.max(0, (Number(s?.students) || 0) - (Number(s?.complete_students) || 0));

  const confirmApprove = async () => {
    if (!approving) return;
    const id = approving.id;
    setApproving(null);
    await act(id, 'approve');
    setViewing(null);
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
        <Alert
          color={banner.kind === 'ok' ? 'green' : 'red'}
          variant="light"
          radius="md"
          mb="md"
        >
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <Text component="span" size="sm" style={{ flex: 1 }}>{banner.text}</Text>
            <button type="button" onClick={() => setBanner(null)} className={classes.dismiss}>dismiss</button>
          </Group>
        </Alert>
      )}

      {/* status tabs */}
      <div className={classes.tabs} role="group" aria-label="Submission status">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`${classes.tab} ${tab === t ? classes.tabActive : ''}`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {loading ? <Spinner label="Loading submissions…" /> : subs.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={`Nothing ${TAB_LABELS[tab].toLowerCase()}`}
          hint="Teachers hand in batches from Score Entry — they show up here." />
      ) : (
        <div className={classes.list}>
          {subs.map((s, i) => (
            <motion.div key={s.id}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : Math.min(i * 0.04, 0.4) }}
            >
              <Paper withBorder p="md">
                <div className={classes.cardHead}>
                  <span className={`${classes.statusPill} ${STATUS_TONE[s.status] || ''}`}>
                    <Lock size={11} /> {String(s.status).replace('_', ' ')}
                  </span>
                  <span className={classes.subject}>{s.subject}</span>
                  <span className={classes.meta}>{s.class} · Term {s.term} · {s.session}</span>
                  <span className={classes.marks}>
                    {s.complete_students ?? 0} of {s.students} students complete
                    {' · '}{s.marks} of {s.students * Math.max(1, s.components || 1)} marks
                  </span>
                </div>
                <div className={classes.byline}>
                  Entered by {s.entered_by}
                  {s.reviewed_by && <> · reviewed by <b>{s.reviewed_by}</b></>}
                  {s.comment && <> · <b>{s.comment}</b></>}
                </div>
                <div className={classes.actions}>
                  <Button variant="ghost" icon={Eye} onClick={() => openMarks(s)}>
                    View marks
                  </Button>
                  {s.status === 'submitted' && (
                    <Button icon={PlayCircle} onClick={() => act(s.id, 'start-review')} disabled={busy === s.id + 'start-review'}
                      loading={busy === s.id + 'start-review'}>
                      Start review
                    </Button>
                  )}
                  {s.status === 'under_review' && (
                    <>
                      <Button icon={ThumbsUp} onClick={() => setApproving(s)} disabled={busy === s.id + 'approve'}
                        loading={busy === s.id + 'approve'}>
                        Approve
                      </Button>
                      <Button variant="ghost" icon={RotateCcw} onClick={() => { setReturning(s); setComment(''); }}>Return with note</Button>
                    </>
                  )}
                  {s.status === 'approved' && (
                    <>
                      {/* the backend accepts return-on-approved (submitted / under_review / approved → returned) */}
                      <Button variant="ghost" icon={RotateCcw} onClick={() => { setReturning(s); setComment(''); }}>Return with note</Button>
                      <span className={classes.approvedNote}>
                        Approved — ready to publish
                      </span>
                    </>
                  )}
                </div>
              </Paper>
            </motion.div>
          ))}
        </div>
      )}

      {/* read-only marks drawer */}
      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        wide
        title={viewing
          ? `${viewing.submission.subject} — ${viewing.submission.class}, Term ${viewing.submission.term}`
          : ''}
      >
        {viewing && (
          <div className={classes.marksWrap}>
            <div className={classes.marksMeta}>
              <span className={`${classes.statusPill} ${STATUS_TONE[viewing.submission.status] || ''}`}>
                <Lock size={11} /> {String(viewing.submission.status).replace('_', ' ')}
              </span>
              <span>{viewing.submission.session}</span>
              <span>Entered by {viewing.submission.entered_by}</span>
              {viewing.submission.reviewed_by && <span>Reviewed by {viewing.submission.reviewed_by}</span>}
            </div>
            {viewing.submission.comment && (
              <Alert color="yellow" variant="light" radius="md" p="sm">
                <Text size="sm"><b>Officer's note:</b> {viewing.submission.comment}</Text>
              </Alert>
            )}
            {viewing.loading ? <Spinner label="Loading the marks…" /> : viewing.error ? (
              <Alert color="red" variant="light" radius="md">{viewing.error}</Alert>
            ) : viewing.grid && (
              <>
                <div className={classes.marksScroll}>
                  <Table verticalSpacing="xs" horizontalSpacing="sm" className={classes.marksTable}>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Student</Table.Th>
                        <Table.Th>Admission №</Table.Th>
                        {viewing.grid.components.map((c) => (
                          <Table.Th key={c.id} className={classes.num}>
                            {c.component_name}
                            <span className={classes.maxLabel}>max {c.max_score}</span>
                          </Table.Th>
                        ))}
                        <Table.Th className={classes.num}>Total</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {viewing.grid.students.map((st) => {
                        const vals = viewing.grid.components.map((c) => st.values?.[c.id]);
                        const entered = vals.filter((v) => v !== null && v !== undefined);
                        const total = entered.reduce((a, b) => a + Number(b), 0);
                        return (
                          <Table.Tr key={st.student_id}>
                            <Table.Td className={classes.student}>{st.name}</Table.Td>
                            <Table.Td className={classes.admission}>{st.admission_number}</Table.Td>
                            {viewing.grid.components.map((c) => (
                              <Table.Td key={c.id} className={classes.num}>
                                {st.values?.[c.id] ?? '—'}
                              </Table.Td>
                            ))}
                            <Table.Td className={`${classes.num} ${classes.total}`}>
                              {entered.length ? total.toFixed(1) : '—'}
                            </Table.Td>
                          </Table.Tr>
                        );
                      })}
                    </Table.Tbody>
                  </Table>
                </div>
                <Text size="xs" c="dimmed">
                  Blanks mean “not taken” and are not scored as zero. Component maxima come from the
                  school's current assessment scheme.
                </Text>
              </>
            )}
            <Group justify="flex-end" gap="sm" className={classes.marksActions}>
              <Button variant="ghost" onClick={() => setViewing(null)}>Close</Button>
              {viewing.submission.status === 'under_review' && (
                <>
                  <Button variant="ghost" icon={RotateCcw} onClick={() => {
                    const s = viewing.submission;
                    setViewing(null);
                    setReturning(s);
                    setComment('');
                  }}>
                    Return with note
                  </Button>
                  <Button icon={ThumbsUp} loading={busy === viewing.submission.id + 'approve'}
                    onClick={() => {
                      const s = viewing.submission;
                      setViewing(null);
                      setApproving(s);
                    }}>
                    Approve this batch
                  </Button>
                </>
              )}
            </Group>
          </div>
        )}
      </Modal>

      {/* approve confirmation — blanks are shown before the batch is locked */}
      <Modal
        open={!!approving}
        onClose={() => setApproving(null)}
        title={`Approve ${approving?.subject || ''} — ${approving?.class || ''}`}
      >
        {approving && (
          <Stack gap="md">
            {missingOf(approving) > 0 ? (
              <Alert color="yellow" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
                <Text size="sm">
                  <b>{missingOf(approving)} mark{missingOf(approving) === 1 ? '' : 's'}</b> are still blank
                  {incompleteOf(approving) > 0 && (
                    <> across <b>{incompleteOf(approving)} student{incompleteOf(approving) === 1 ? '' : 's'}</b></>
                  )}
                  . Approving now publishes the batch with those blanks — they are never scored as zero,
                  but they will also not appear on the report card.
                </Text>
              </Alert>
            ) : (
              <Alert color="green" variant="light" radius="md" icon={<ThumbsUp size={16} />}>
                <Text size="sm">
                  Every mark in this batch is filled in: {approving.marks} of{' '}
                  {(Number(approving.students) || 0) * Math.max(1, Number(approving.components) || 1)}.
                </Text>
              </Alert>
            )}
            <Text size="sm" c="dimmed">
              Approved batches are locked and ready to publish. Use “Return with note” instead if the
              teacher needs to complete or correct the marks.
            </Text>
            <Group justify="flex-end" gap="sm">
              <Button variant="ghost" onClick={() => setApproving(null)}>Cancel</Button>
              <Button icon={ThumbsUp} onClick={confirmApprove}>
                {missingOf(approving) > 0 ? 'Approve with blanks' : 'Approve batch'}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>

      {/* return modal */}
      <Modal open={!!returning} onClose={() => setReturning(null)} title={`Return ${returning?.subject || ''} for correction`}>
        <form onSubmit={submitReturn}>
          <Stack gap="md">
            <p className={classes.hint}>
              The batch goes back to the teacher as a correctable draft. Tell them what to fix.
            </p>
            <textarea autoFocus rows={3} className={classes.textarea}
              placeholder="e.g. Check the Third CA marks for the last five students…"
              value={comment} onChange={(e) => setComment(e.target.value)} />
            <Group justify="flex-end" gap="sm">
              <Button type="button" variant="ghost" onClick={() => setReturning(null)}>Cancel</Button>
              <Button type="submit" icon={RotateCcw} disabled={comment.trim().length < 3 || busy === returning?.id + 'return'}>
                Return with note
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </div>
  );
}
