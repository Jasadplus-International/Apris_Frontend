import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Checkbox, Group, Select, SimpleGrid, Table, Text, TextInput,
} from '@mantine/core';
import {
  IconSchool as GraduationCap, IconRefresh as RefreshCw, IconThumbUp as ThumbsUp,
  IconArrowBackUp as Undo2, IconUserMinus as UserMinus,
} from '@tabler/icons-react';
import { PageHeader, Button, Spinner, EmptyState, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import classes from './PromotionPage.module.css';

const VERDICT_LABELS = {
  promoted: 'Promoted', promoted_on_trial: 'Promoted on trial',
  advised_to_repeat: 'Advised to repeat', graduated: 'Graduated',
};
const SUGGEST_ICONS = { promote: ThumbsUp, repeat: Undo2, graduate: UserMinus };

/**
 * Promotion — end of session: review every student with their verdict and
 * suggested next class, adjust any decision, then apply. The new session
 * is created with Terms 1-3 and all enrollments move in one transaction.
 */
export default function PromotionPage() {
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState('');
  const [toName, setToName] = useState('');
  const [decisions, setDecisions] = useState({});
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);

  useEffect(() => {
    authFetch(`${API}/api/secondary/sessions`)
      .then((r) => (r.ok ? r.json() : [])).then(setSessions)
      .finally(() => setLoading(false));
  }, []);

  const load = useCallback(async (sid) => {
    if (!sid) {
      setPreview(null);
      const r = await authFetch(`${API}/api/secondary/sessions`);
      if (r.ok) setSessions(await r.json());
      return;
    }
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/promotion/preview?session_id=${sid}`);
      if (r.ok) {
        const d = await r.json();
        setPreview(d);
        // default the target session name to the natural next one
        const yr = parseInt(d.from_session.session_name.slice(0, 4), 10);
        setToName(`${yr + 1}/${yr + 2}`);
        // pre-seed decisions with each student's suggestion
        const seed = {};
        for (const s of d.students) seed[s.student_id] = s.suggestion;
        setDecisions(seed);
      }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(sessionId); }, [sessionId, load]);

  const counts = useMemo(() => {
    const c = { promote: 0, repeat: 0, graduate: 0 };
    for (const s of preview?.students || []) c[decisions[s.student_id] || s.suggestion] = (c[decisions[s.student_id] || s.suggestion] || 0) + 1;
    return c;
  }, [preview, decisions]);

  const sessionNameOk = /^\d{4}\/\d{4}$/.test(toName.trim());

  const apply = () => {
    if (busy || !preview || !sessionNameOk) return;
    setConfirmChecked(false);
    setConfirmOpen(true);
  };

  const doApply = async () => {
    if (busy || !preview || !confirmChecked) return;
    setBusy(true); setBanner(null);
    try {
      const payload = {
        from_session_id: sessionId, to_session_name: toName.trim(),
        decisions: (preview.students || []).map((s) => ({
          student_id: s.student_id,
          action: decisions[s.student_id] || s.suggestion,
        })),
      };
      const r = await authFetch(`${API}/api/secondary/promotion/apply`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Applying failed.' });
      else {
        setBanner({
          kind: 'ok',
          text: `${d.promoted} promoted, ${d.repeated} repeating, ${d.graduated} graduated into ${d.to_session}. Activate that session when school resumes.`,
        });
        setConfirmOpen(false);
        setPreview(null);
        load('');
      }
    } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Administration · End of session"
        title="Promotion"
        subtitle="Review each student's verdict, adjust any decision, and move the whole school into the next session in one transaction."
      />

      {banner && (
        <Alert
          mb="md"
          radius="md"
          variant="light"
          color={banner.kind === 'ok' ? 'green' : 'red'}
          withCloseButton={false}
        >
          {banner.text}
        </Alert>
      )}

      <div className={classes.filters}>
        <Select
          value={sessionId}
          onChange={(value) => setSessionId(value || '')}
          data={[
            { value: '', label: 'Ending session…' },
            ...sessions.map((s) => ({
              value: String(s.id),
              label: `${s.session_name}${s.is_active ? ' · active' : ''}`,
            })),
          ]}
          allowDeselect={false}
          aria-label="Ending session"
        />
        <TextInput
          placeholder="New session name (e.g. 2026/2027)"
          value={toName}
          onChange={(e) => setToName(e.target.value)}
          aria-label="New session name"
        />
      </div>

      {loading ? <Spinner label="Loading the school roll…" /> : !preview ? (
        <EmptyState icon={GraduationCap} title="Choose the ending session"
          hint="Every student enrolled in that session appears with their verdict and suggested placement." />
      ) : (
        <>
          {/* decision summary strip */}
          <SimpleGrid cols={3} spacing="md" mb="md">
            {[['Promoting', counts.promote, classes.statPromote], ['Repeating', counts.repeat, classes.statRepeat],
              ['Graduating', counts.graduate, classes.statGraduate]].map(([label, num, tone]) => (
              <div key={label} className={classes.statCard}>
                <div className={classes.statLabel}>{label}</div>
                <div className={`${classes.statValue} ${tone}`}>{num}</div>
              </div>
            ))}
          </SimpleGrid>

          <div className={classes.sheet}>
            <Table.ScrollContainer minWidth={760}>
              <Table verticalSpacing="xs" horizontalSpacing="md">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Student</Table.Th>
                    <Table.Th className={classes.nowrap}>Current class</Table.Th>
                    <Table.Th className={classes.right}>Average</Table.Th>
                    <Table.Th className={classes.nowrap}>Next class</Table.Th>
                    <Table.Th className={classes.nowrap}>Engine verdict</Table.Th>
                    <Table.Th>Decision</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {preview.students.map((s) => {
                    const Icon = SUGGEST_ICONS[s.suggestion] || RefreshCw;
                    const action = decisions[s.student_id] || s.suggestion;
                    const isSS3 = String(s.class_level || '').toUpperCase() === 'SS3';
                    return (
                      <Table.Tr key={s.student_id}>
                        <Table.Td>
                          <div className={classes.studentName}>{s.name}</div>
                          <div className={classes.admission}>{s.admission_number}</div>
                        </Table.Td>
                        <Table.Td className={classes.nowrap}>{s.class}</Table.Td>
                        <Table.Td className={classes.average}>
                          {s.average != null ? `${s.average}%` : '-'}
                        </Table.Td>
                        <Table.Td className={classes.nowrap}>
                          {s.suggested_class_level
                            ? `${s.suggested_class_level}${s.suggested_class_arm || ''}`
                            : 'Graduate'}
                        </Table.Td>
                        <Table.Td className={classes.nowrap}>
                          {s.verdict ? (
                            <span className={classes.verdict}>{VERDICT_LABELS[s.verdict] || s.verdict}</span>
                          ) : (
                            <span className={classes.suggest}>
                              <Icon size={12} /> suggest {s.suggestion}
                            </span>
                          )}
                        </Table.Td>
                        <Table.Td>
                          <Select
                            className={classes.decisionSelect}
                            value={action}
                            onChange={(value) => { if (value) setDecisions({ ...decisions, [s.student_id]: value }); }}
                            data={isSS3 ? [
                              { value: 'graduate', label: 'Graduate (leaves the school)' },
                              { value: 'repeat', label: 'Repeat SS3' },
                            ] : [
                              { value: 'promote', label: `Promote to ${s.suggested_class_level || 'next class'}${s.suggested_class_arm || ''}` },
                              { value: 'repeat', label: 'Repeat the same class' },
                            ]}
                            allowDeselect={false}
                            aria-label={`Decision for ${s.name}`}
                          />
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </div>

          <div className={classes.footerBar}>
            <Button icon={GraduationCap} onClick={apply} disabled={busy || !sessionNameOk} loading={busy}>
              Apply promotion into {toName || 'the new session'}
            </Button>
            <Text className={classes.footerHint}>
              {sessionNameOk
                ? `Promotions open enrollments in ${toName} immediately — activate it when school resumes.`
                : 'Type the new session as 2026/2027 before applying.'}
            </Text>
          </div>
        </>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm promotion"
      >
        <div className={classes.confirmBody}>
          <Text size="sm">
            Moving <b>{preview?.students.length || 0} students</b> from{' '}
            <b>{preview?.from_session?.session_name || 'this session'}</b> into <b>{toName}</b>.
          </Text>
          <Text size="sm" c="dimmed">
            {counts.promote} promoting · {counts.repeat} repeating · {counts.graduate} graduating.
            New enrollments are opened immediately; the target session stays inactive until you
            activate it.
          </Text>
          <Alert color="yellow" variant="light" radius="md">
            Only SS3 students can graduate. This action changes the registry for every student in
            one transaction; check the decision column before continuing.
          </Alert>
          <Checkbox
            checked={confirmChecked}
            onChange={(e) => setConfirmChecked(e.currentTarget.checked)}
            label={`I have checked all ${preview?.students.length || 0} decisions`}
          />
          <Group justify="flex-end" gap="sm">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button icon={GraduationCap} onClick={doApply} disabled={!confirmChecked || busy} loading={busy}>
              Apply promotion
            </Button>
          </Group>
        </div>
      </Modal>
    </div>
  );
}
