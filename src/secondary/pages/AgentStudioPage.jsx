import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Checkbox, Group, NumberInput, Paper, Select, SimpleGrid, Stack, Text,
  TextInput, Textarea,
} from '@mantine/core';
import {
  IconRobot as Robot,
  IconPlus as Plus,
  IconPlayerPlay as Play,
  IconTrash as Trash,
  IconPencil as Pencil,
  IconSparkles as Sparkles,
  IconCircleCheck as CheckCircle,
  IconAlertTriangle as AlertTriangle,
  IconMail as Mail,
  IconMessage as MessageSquare,
  IconDownload as Download,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './AgentStudioPage.module.css';

const VERDICT = {
  ready: { label: 'Passed', color: 'green' },
  review: { label: 'Worth a look', color: 'yellow' },
  not_ready: { label: 'Needs attention', color: 'red' },
};

const SEVERITY_LABEL = { blocker: 'Blocker', warning: 'Warning', note: 'Note' };

function skillDefaults(skill) {
  return Object.fromEntries((skill.config || []).map((f) => [f.key, f.default]));
}

/**
 * Agent Studio — build deterministic, rule-based agents from a safe skill
 * catalogue. Everything runs on the school's own backend: no API key, no
 * credits, no model. Agents read data and return findings/proposals; they
 * never write.
 */
export default function AgentStudioPage() {
  const [data, setData] = useState(null);          // {engine, agents, skills}
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const [editor, setEditor] = useState(null);      // {id?, name, description, skills}
  const [saving, setSaving] = useState(false);

  const [runAgentDef, setRunAgentDef] = useState(null);
  const [runForm, setRunForm] = useState({ term_id: '', class_id: '' });
  const [runBusy, setRunBusy] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [runErr, setRunErr] = useState('');
  const [applying, setApplying] = useState(null);  // {done,total}

  // Fee reminders: prepared drafts, then an explicit send.
  const [feeOpen, setFeeOpen] = useState(false);
  const [feeBusy, setFeeBusy] = useState(false);
  const [feeRows, setFeeRows] = useState([]);
  const [feeChannel, setFeeChannel] = useState('sms');
  const [feeProviders, setFeeProviders] = useState({ sms: false, email: false });
  const [feeMeta, setFeeMeta] = useState(null);
  const [feeErr, setFeeErr] = useState('');
  const [feeSending, setFeeSending] = useState(false);
  const [feeFailures, setFeeFailures] = useState([]);

  const skillMap = useMemo(
    () => Object.fromEntries((data?.skills || []).map((s) => [s.key, s])),
    [data],
  );

  const loadAgents = useCallback(async () => {
    const r = await authFetch(`${API}/api/secondary/agents`);
    if (r.ok) setData(await r.json());
  }, []);

  const loadOptions = useCallback(async () => {
    const [sr, cr] = await Promise.all([
      authFetch(`${API}/api/secondary/sessions`),
      authFetch(`${API}/api/secondary/classes`),
    ]);
    if (cr.ok) setClasses(await cr.json());
    if (sr.ok) {
      const sessions = await sr.json();
      const next = sessions.flatMap((s) => (s.terms || []).map((t) => ({
        ...t,
        session: s.session_name,
        session_active: s.is_active,
      }))).sort((a, b) => b.session.localeCompare(a.session) || a.term_number - b.term_number);
      setTerms(next);
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { await Promise.all([loadAgents(), loadOptions()]); }
      finally { setLoading(false); }
    })();
  }, [loadAgents, loadOptions]);

  const defaultTermId = useMemo(() => {
    const current = terms.find((t) => t.is_current)
      || terms.find((t) => t.session_active)
      || terms[0];
    return current ? String(current.id) : '';
  }, [terms]);

  const termData = terms.map((t) => ({
    value: String(t.id),
    label: `${t.session} · Term ${t.term_number}${t.result_published ? ' · published' : ''}`,
  }));
  const classData = classes.map((c) => ({ value: String(c.id), label: c.display_name }));

  const needsClass = (agent) => (agent.skills || []).some((s) => skillMap[s.key]?.requires_class);

  // ------------------------------------------------------------- editor --
  const openNew = () => setEditor({ id: null, name: '', description: '', skills: [] });

  const openEdit = (agent) => setEditor({
    id: agent.id,
    name: agent.name,
    description: agent.description || '',
    skills: (agent.skills || []).map((s) => ({ key: s.key, config: { ...(s.config || {}) } })),
  });

  const toggleSkill = (skill) => {
    setEditor((prev) => {
      if (!prev) return prev;
      const on = prev.skills.some((s) => s.key === skill.key);
      return {
        ...prev,
        skills: on
          ? prev.skills.filter((s) => s.key !== skill.key)
          : [...prev.skills, { key: skill.key, config: skillDefaults(skill) }],
      };
    });
  };

  const setSkillConfig = (key, field, value) => {
    setEditor((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.key === key
        ? { ...s, config: { ...s.config, [field]: value } }
        : s)),
    }));
  };

  const saveEditor = async () => {
    if (!editor || saving) return;
    if (!editor.name.trim()) { setBanner({ kind: 'err', text: 'Give the agent a name.' }); return; }
    if (!editor.skills.length) { setBanner({ kind: 'err', text: 'Choose at least one skill.' }); return; }
    setSaving(true);
    try {
      const payload = {
        name: editor.name.trim(),
        description: editor.description.trim(),
        skills: editor.skills,
      };
      const r = await authFetch(
        `${API}/api/secondary/agents${editor.id ? `/${editor.id}` : ''}`,
        { method: editor.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) },
      );
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Saving the agent failed.' }); return; }
      setEditor(null);
      setBanner({ kind: 'ok', text: `${d.name} saved.` });
      await loadAgents();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setSaving(false); }
  };

  const deleteAgent = async (agent) => {
    if (!window.confirm(`Delete "${agent.name}"? Its past runs stay in the audit trail.`)) return;
    const r = await authFetch(`${API}/api/secondary/agents/${agent.id}`, { method: 'DELETE' });
    if (r.ok) {
      setBanner({ kind: 'ok', text: `${agent.name} deleted.` });
      await loadAgents();
    } else {
      const d = await r.json().catch(() => null);
      setBanner({ kind: 'err', text: d?.detail || 'Delete failed.' });
    }
  };

  // ---------------------------------------------------------------- run --
  const openRun = (agent) => {
    setRunAgentDef(agent);
    setRunForm({ term_id: defaultTermId, class_id: '' });
    setRunResult(null);
    setRunErr('');
  };

  const runNow = async () => {
    if (!runAgentDef || runBusy) return;
    if (!runForm.term_id) { setRunErr('Choose a term first.'); return; }
    if (needsClass(runAgentDef) && !runForm.class_id) { setRunErr('This agent needs a class arm.'); return; }
    setRunBusy(true);
    setRunErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/agents/${runAgentDef.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term_id: runForm.term_id,
          ...(runForm.class_id ? { class_id: runForm.class_id } : {}),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setRunErr(d?.detail || 'The agent could not run.'); return; }
      setRunResult({
        ...d,
        proposals: (d.proposals || []).map((p) => ({
          ...p,
          include: !p.has_existing_teacher_remark && !p.has_existing_principal_remark,
          teacher: p.teacher_remark || '',
          principal: p.principal_remark || '',
        })),
      });
      await loadAgents();
    } catch {
      setRunErr('Could not reach the server.');
    } finally { setRunBusy(false); }
  };

  const updateProposal = (studentId, patch) => {
    setRunResult((prev) => ({
      ...prev,
      proposals: prev.proposals.map((p) => (p.student_id === studentId ? { ...p, ...patch } : p)),
    }));
  };

  const applyProposals = async () => {
    if (!runResult || applying) return;
    const chosen = runResult.proposals.filter((p) => p.include && (p.teacher.trim() || p.principal.trim()));
    if (!chosen.length) return;
    setApplying({ done: 0, total: chosen.length });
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
              term_id: runResult.term_id,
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
        setApplying({ done, total: chosen.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, chosen.length) }, worker));
    setApplying(null);
    if (failures.length) {
      setBanner({
        kind: 'err',
        text: `${failures.length} remark(s) were not saved: ${failures.slice(0, 3).map((f) => f.name).join(', ')}`,
      });
    } else {
      setRunAgentDef(null);
      setRunResult(null);
      setBanner({ kind: 'ok', text: `${chosen.length} remark(s) applied — republish to refresh the printed cards.` });
    }
  };

  // ------------------------------------------------------ fee reminders --
  const feeRan = !!(
    runResult
    && (runResult.steps || []).some(
      (s) => s.skill === 'fee_followup' && s.status === 'completed',
    )
  );

  const openFeeReminders = async () => {
    if (!runResult || feeBusy) return;
    setFeeBusy(true);
    setFeeErr('');
    setFeeFailures([]);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/reminders/prepare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term_id: runResult.term_id,
          ...(runResult.class_id ? { class_id: runResult.class_id } : {}),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'Could not prepare fee reminders.' });
        return;
      }
      if (!d.reminders?.length) {
        setBanner({ kind: 'ok', text: d.message || 'No outstanding fees to follow up.' });
        return;
      }
      const providers = d.providers || { sms: false, email: false };
      const channel = providers.sms ? 'sms' : (providers.email ? 'email' : 'sms');
      setFeeProviders(providers);
      setFeeChannel(channel);
      setFeeRows(d.reminders.map((x) => ({
        ...x,
        include: channel === 'sms' ? x.has_phone : x.has_email,
        sms: x.sms_message || '',
        email_subject: x.email_subject || '',
        email: x.email_message || '',
      })));
      setFeeMeta({ termLabel: d.term_label, school: d.school, count: d.count });
      setFeeOpen(true);
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setFeeBusy(false); }
  };

  const changeFeeChannel = (channel) => {
    setFeeChannel(channel);
    setFeeRows((rows) => rows.map((r) => ({
      ...r,
      include: channel === 'sms' ? r.has_phone : r.has_email,
    })));
  };

  const updateFeeRow = (studentId, patch) => {
    setFeeRows((rows) => rows.map((r) => (r.student_id === studentId ? { ...r, ...patch } : r)));
  };

  const sendFeeReminders = async () => {
    if (!runResult || feeSending) return;
    if (feeChannel === 'sms' && !feeProviders.sms) {
      setFeeErr('SMS is not configured on this server.');
      return;
    }
    if (feeChannel === 'email' && !feeProviders.email) {
      setFeeErr('Email is not configured on this server.');
      return;
    }
    const chosen = feeRows.filter((r) => r.include
      && (feeChannel === 'sms' ? r.sms.trim() : r.email.trim()));
    if (!chosen.length) return;

    setFeeSending(true);
    setFeeErr('');
    setFeeFailures([]);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/reminders/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term_id: runResult.term_id,
          ...(runResult.class_id ? { class_id: runResult.class_id } : {}),
          channel: feeChannel,
          reminders: chosen.map((row) => ({
            student_id: row.student_id,
            message: feeChannel === 'sms' ? row.sms.trim() : row.email.trim(),
            ...(feeChannel === 'email' ? { subject: row.email_subject.trim() } : {}),
          })),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setFeeErr(d?.detail || 'Sending failed.');
        return;
      }
      setFeeFailures(d.failed || []);
      if ((d.failed || []).length) {
        setBanner({ kind: 'err', text: `${d.sent} sent, ${d.failed.length} failed.` });
      } else {
        setFeeOpen(false);
        setFeeRows([]);
        setRunAgentDef(null);
        setRunResult(null);
        setBanner({ kind: 'ok', text: `${d.sent} fee reminder${d.sent === 1 ? '' : 's'} sent.` });
      }
    } catch {
      setFeeErr('Could not reach the server.');
    } finally { setFeeSending(false); }
  };

  const exportFeeCsv = () => {
    const rows = feeRows.filter((r) => r.include);
    if (!rows.length) return;
    const esc = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = ['Admission', 'Student', 'Class', 'Fee status', 'Guardian',
      'Phone', 'Email', 'Subject', 'Message'];
    const body = rows.map((r) => [
      r.admission_number, r.name, r.class_name, r.fee_label, r.guardian_name,
      r.guardian_phone, r.guardian_email,
      feeChannel === 'email' ? r.email_subject : '',
      feeChannel === 'sms' ? r.sms : r.email,
    ].map(esc).join(','));
    const csv = [header.map(esc).join(','), ...body].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fee-reminders-${(feeMeta?.termLabel || 'term').replace(/[^\w-]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const feeChannelData = [
    { value: 'sms', label: feeProviders.sms ? 'SMS' : 'SMS — not configured', disabled: !feeProviders.sms },
    { value: 'email', label: feeProviders.email ? 'Email' : 'Email — not configured', disabled: !feeProviders.email },
  ];
  const feeSelected = feeRows.filter((r) => r.include
    && (feeChannel === 'sms' ? r.sms.trim() : r.email.trim())).length;

  if (loading || !data) return <Spinner label="Loading agents…" />;

  return (
    <div className={styles.page}>
      <PageHeader
        title="AI Agents"
        subtitle="Build your own agents from safe checks. They run on your own server — no credits, no external model."
        actions={<Button icon={Plus} onClick={openNew}>New agent</Button>}
      />

      <Alert color="blue" variant="light" radius="md" mb="md" icon={<Robot size={16} />}>
        <Text size="sm">
          An agent is a named set of deterministic checks. It reads school data and returns findings
          or drafts — it <b>never writes</b>. Remark drafts are applied through the normal report-card
          endpoint after you approve them.
        </Text>
      </Alert>

      {banner && (
        <Alert color={banner.kind === 'ok' ? 'green' : 'red'} variant="light" radius="md" mb="md"
          icon={banner.kind === 'ok' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
          withCloseButton onClose={() => setBanner(null)}>
          <Text size="sm">{banner.text}</Text>
        </Alert>
      )}

      {data.agents.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No agents yet"
          hint="Create one from the safe catalogue: readiness checks, missing marks, attendance, performance and remark drafts."
          action={<Button icon={Plus} onClick={openNew}>Build the first agent</Button>}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing="md">
          {data.agents.map((agent) => (
            <Paper key={agent.id} className={styles.card}>
              <div className={styles.cardHead}>
                <div className={styles.cardTitleWrap}>
                  <Text className={styles.cardTitle}>{agent.name}</Text>
                  <Text size="xs" c="dimmed">
                    {agent.skills.length} check{agent.skills.length === 1 ? '' : 's'}
                    {' · '}
                    {agent.output_kind === 'proposal' ? 'remark drafts' : 'report'}
                  </Text>
                </div>
                <span className={`${styles.kind} ${agent.output_kind === 'proposal' ? styles.kindProposal : ''}`}>
                  {agent.output_kind === 'proposal' ? 'Proposal' : 'Report'}
                </span>
              </div>

              <Text size="sm" className={styles.cardDesc}>
                {agent.description || 'No description.'}
              </Text>

              <div className={styles.chips}>
                {(agent.skills || []).map((s) => (
                  <span key={s.key} className={styles.chip}>
                    {skillMap[s.key]?.label || s.key}
                  </span>
                ))}
              </div>

              <div className={styles.cardFoot}>
                <span className={styles.lastRun}>
                  {agent.last_run
                    ? `Last run ${new Date(agent.last_run.created_at).toLocaleString('en-GB')}`
                    : 'Never run'}
                </span>
                <Group gap={6}>
                  <Button variant="ghost" icon={Pencil} onClick={() => openEdit(agent)}>Edit</Button>
                  <Button variant="ghost" icon={Trash} onClick={() => deleteAgent(agent)}>Delete</Button>
                  <Button icon={Play} onClick={() => openRun(agent)}>Run</Button>
                </Group>
              </div>
            </Paper>
          ))}
        </SimpleGrid>
      )}

      {/* ------------------------------------------------------- editor -- */}
      <Modal
        open={!!editor}
        onClose={() => { if (!saving) setEditor(null); }}
        title={editor?.id ? `Edit ${editor.name}` : 'New agent'}
        wide
      >
        {editor && (
          <Stack gap="md">
            <TextInput
              label="Agent name"
              value={editor.name}
              maxLength={80}
              onChange={(e) => setEditor({ ...editor, name: e.currentTarget.value })}
              placeholder="e.g. End-of-term readiness check"
            />
            <Textarea
              label="What is it for?"
              description="Shown on the agent card. It is a note for staff — the skills below decide what actually runs."
              value={editor.description}
              maxLength={300}
              minRows={2}
              onChange={(e) => setEditor({ ...editor, description: e.currentTarget.value })}
            />

            <div>
              <Text size="sm" fw={600} mb={4}>Checks this agent runs</Text>
              <Text size="xs" c="dimmed" mb="sm">
                Each check is deterministic and read-only. They run in the order shown in the catalogue.
              </Text>
              <div className={styles.skillList}>
                {data.skills.map((skill) => {
                  const picked = editor.skills.find((s) => s.key === skill.key);
                  return (
                    <div key={skill.key} className={`${styles.skillRow} ${picked ? styles.skillRowOn : ''}`}>
                      <Checkbox
                        checked={!!picked}
                        onChange={() => toggleSkill(skill)}
                        label={<span className={styles.skillLabel}>{skill.label}</span>}
                      />
                      <p className={styles.skillDesc}>{skill.description}</p>
                      {(skill.requires_class || skill.requires_publication) && (
                        <div className={styles.skillTags}>
                          {skill.requires_class && <span>needs a class arm</span>}
                          {skill.requires_publication && <span>needs published results</span>}
                        </div>
                      )}
                      {picked && skill.config?.length > 0 && (
                        <div className={styles.configGrid}>
                          {skill.config.map((field) => (
                            <NumberInput
                              key={field.key}
                              label={field.label}
                              description={field.help}
                              value={picked.config[field.key] ?? field.default}
                              min={field.min}
                              max={field.max}
                              onChange={(value) => setSkillConfig(skill.key, field.key, value)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <Group justify="space-between" align="center">
              <Text size="xs" c="dimmed">
                {editor.skills.length} selected · runs on your server · no API key
              </Text>
              <Group gap="sm">
                <Button variant="ghost" onClick={() => setEditor(null)} disabled={saving}>Cancel</Button>
                <Button onClick={saveEditor} loading={saving} disabled={!editor.skills.length}>
                  {editor.id ? 'Save changes' : 'Create agent'}
                </Button>
              </Group>
            </Group>
          </Stack>
        )}
      </Modal>

      {/* ---------------------------------------------------------- run -- */}
      <Modal
        open={!!runAgentDef}
        onClose={() => {
          if (!runBusy && !applying && !feeSending) {
            setRunAgentDef(null);
            setRunResult(null);
            setFeeOpen(false);
          }
        }}
        title={runAgentDef ? `Run — ${runAgentDef.name}` : 'Run agent'}
        wide
      >
        {runAgentDef && (
          <Stack gap="md">
            <div className={styles.runSelectors}>
              <Select
                label="Term"
                placeholder="Choose a term"
                data={termData}
                value={runForm.term_id || null}
                onChange={(value) => setRunForm({ ...runForm, term_id: value ?? '' })}
                searchable
              />
              {needsClass(runAgentDef) && (
                <Select
                  label="Class arm"
                  placeholder="Choose a class"
                  data={classData}
                  value={runForm.class_id || null}
                  onChange={(value) => setRunForm({ ...runForm, class_id: value ?? '' })}
                  searchable
                />
              )}
            </div>

            <Group justify="space-between" align="center">
              <Text size="xs" c="dimmed">
                {(runAgentDef.skills || []).map((s) => skillMap[s.key]?.label || s.key).join(' · ')}
              </Text>
              <Button icon={Play} onClick={runNow} loading={runBusy}>Run agent</Button>
            </Group>

            {runErr && <Alert color="red" variant="light" radius="md">{runErr}</Alert>}

            {runResult && (
              <div className={styles.result}>
                <Alert
                  color={VERDICT[runResult.verdict]?.color || 'gray'}
                  variant="light"
                  radius="md"
                  icon={runResult.verdict === 'ready' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
                >
                  <Text size="sm" fw={600} mb={2}>
                    {VERDICT[runResult.verdict]?.label || runResult.verdict}
                  </Text>
                  <Text size="sm">{runResult.summary}</Text>
                </Alert>

                <div className={styles.steps}>
                  {runResult.steps.map((step) => (
                    <div key={step.skill} className={styles.step}>
                      <span className={`${styles.stepDot} ${step.status === 'completed' ? styles.stepDone : styles.stepSkip}`} />
                      <span className={styles.stepLabel}>{step.label}</span>
                      <span className={styles.stepMeta}>
                        {step.status === 'completed'
                          ? `${step.checked} checked${step.findings ? ` · ${step.findings} finding(s)` : ''}${step.proposals ? ` · ${step.proposals} draft(s)` : ''}`
                          : step.reason || 'skipped'}
                      </span>
                    </div>
                  ))}
                </div>

                {feeRan && (
                  <div className={styles.feePrompt}>
                    <div>
                      <Text size="sm" fw={600}>Follow up outstanding fees</Text>
                      <Text size="xs" c="dimmed">
                        Draft SMS or email reminders for the guardians, review every message, then send.
                        Nothing is sent until you press Send.
                      </Text>
                    </div>
                    <Button icon={Mail} onClick={openFeeReminders} loading={feeBusy}>
                      Prepare fee reminders
                    </Button>
                  </div>
                )}

                {runResult.findings.length > 0 && (
                  <ul className={styles.findings}>
                    {runResult.findings.map((f, i) => (
                      <li key={`${f.title}-${i}`} className={`${styles.finding} ${styles[`sev_${f.severity}`] || ''}`}>
                        <div className={styles.findingHead}>
                          <span className={`${styles.sevBadge} ${styles[`sevBadge_${f.severity}`] || ''}`}>
                            {SEVERITY_LABEL[f.severity] || f.severity}
                          </span>
                          <b>{f.title}</b>
                        </div>
                        <p>{f.detail}</p>
                        {f.action && <p className={styles.findingAction}>{f.action}</p>}
                      </li>
                    ))}
                  </ul>
                )}

                {runResult.proposals.length > 0 && (
                  <div className={styles.proposals}>
                    <div className={styles.proposalsHead}>
                      <Text size="sm" fw={600}>Remark drafts</Text>
                      <Text size="xs" c="dimmed">
                        {runResult.proposals.filter((p) => p.include).length} of {runResult.proposals.length} selected
                      </Text>
                    </div>
                    <div className={styles.proposalList}>
                      {runResult.proposals.map((p) => (
                        <div key={p.student_id} className={`${styles.proposal} ${p.include ? '' : styles.proposalOff}`}>
                          <div className={styles.proposalHead}>
                            <Checkbox
                              size="xs"
                              checked={p.include}
                              onChange={(e) => updateProposal(p.student_id, { include: e.currentTarget.checked })}
                              aria-label={`Include ${p.name}`}
                            />
                            <span className={styles.proposalName}>{p.name}</span>
                            <span className={styles.proposalMeta}>
                              {p.admission_number}
                              {p.average != null ? ` · ${p.average}%` : ''}
                            </span>
                            {(p.has_existing_teacher_remark || p.has_existing_principal_remark) && (
                              <span className={styles.existing}>already has a remark</span>
                            )}
                          </div>
                          <Textarea
                            label="Class teacher's remark"
                            value={p.teacher}
                            maxLength={300}
                            minRows={2}
                            disabled={!p.include}
                            onChange={(e) => updateProposal(p.student_id, { teacher: e.currentTarget.value })}
                          />
                          <Textarea
                            label="Principal's remark"
                            value={p.principal}
                            maxLength={300}
                            minRows={1}
                            disabled={!p.include}
                            onChange={(e) => updateProposal(p.student_id, { principal: e.currentTarget.value })}
                          />
                          {p.basis && <p className={styles.basis}><b>Based on:</b> {p.basis}</p>}
                        </div>
                      ))}
                    </div>
                    <Group justify="space-between" align="center">
                      <Text size="xs" c="dimmed">
                        {applying ? `Applying ${applying.done} of ${applying.total}…` : 'Nothing is saved until you apply.'}
                      </Text>
                      <Button
                        onClick={applyProposals}
                        loading={!!applying}
                        disabled={!runResult.proposals.some((p) => p.include && (p.teacher.trim() || p.principal.trim()))}
                      >
                        Apply selected remarks
                      </Button>
                    </Group>
                  </div>
                )}
              </div>
            )}
          </Stack>
        )}
      </Modal>

      {/* ------------------------------------------------- fee reminders -- */}
      <Modal
        open={feeOpen}
        onClose={() => { if (!feeSending) setFeeOpen(false); }}
        title={`Fee reminders — ${feeMeta?.termLabel || ''}`}
        wide
      >
        <Stack gap="md">
          <Alert color="yellow" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
            <Text size="sm">
              This sends <b>real messages to guardians</b>. Review every message, untick anyone who
              should not receive one, and check the channel. Nothing is sent until you press Send.
            </Text>
          </Alert>

          {!feeProviders.sms && !feeProviders.email && (
            <Alert color="red" variant="light" radius="md">
              <Text size="sm">
                No delivery channel is configured. Set <b>ARPIS_SMS_URL</b>, <b>ARPIS_SMS_API_KEY</b> and{' '}
                <b>ARPIS_SMS_SENDER</b> for SMS, or <b>RESEND_API_KEY</b>/<b>RESEND_FROM</b> (or SMTP)
                for email.
              </Text>
            </Alert>
          )}

          {feeErr && <Alert color="red" variant="light" radius="md">{feeErr}</Alert>}

          {feeFailures.length > 0 && (
            <Alert color="red" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
              <Text size="sm" mb={4}>{feeFailures.length} reminder(s) were not sent:</Text>
              <Text size="xs" component="ul" style={{ margin: 0, paddingLeft: 18 }}>
                {feeFailures.slice(0, 6).map((f) => (
                  <li key={f.student_id || f.name}>{f.name} — {f.reason}</li>
                ))}
              </Text>
            </Alert>
          )}

          <Group justify="space-between" align="flex-end" gap="md">
            <Select
              label="Channel"
              data={feeChannelData}
              value={feeChannel}
              onChange={(value) => value && changeFeeChannel(value)}
              allowDeselect={false}
              w={260}
            />
            <Text size="xs" c="dimmed">
              {feeMeta?.school || ''} · {feeRows.length} with outstanding fees
            </Text>
          </Group>

          <div className={styles.proposalList}>
            {feeRows.map((row) => (
              <div key={row.student_id} className={`${styles.proposal} ${row.include ? '' : styles.proposalOff}`}>
                <div className={styles.proposalHead}>
                  <Checkbox
                    size="xs"
                    checked={row.include}
                    onChange={(e) => updateFeeRow(row.student_id, { include: e.currentTarget.checked })}
                    aria-label={`Include ${row.name}`}
                  />
                  <span className={styles.proposalName}>{row.name}</span>
                  <span className={styles.proposalMeta}>
                    {row.admission_number} · {row.class_name} · {row.fee_label}
                  </span>
                  {row.last_sent && (
                    <span className={styles.existing}>
                      sent {new Date(row.last_sent).toLocaleDateString('en-GB')}
                    </span>
                  )}
                </div>

                <p className={styles.feeContact}>
                  {feeChannel === 'sms'
                    ? (row.guardian_phone ? `SMS to ${row.guardian_phone}` : 'No guardian phone on file')
                    : (row.guardian_email ? `Email to ${row.guardian_email}` : 'No guardian email on file')}
                </p>

                {feeChannel === 'sms' ? (
                  <div className={styles.feeField}>
                    <Textarea
                      label="SMS message"
                      value={row.sms}
                      maxLength={480}
                      minRows={2}
                      disabled={!row.include}
                      onChange={(e) => updateFeeRow(row.student_id, { sms: e.currentTarget.value })}
                    />
                    <span className={styles.feeCount}>{row.sms.length}/480</span>
                  </div>
                ) : (
                  <>
                    <TextInput
                      label="Subject"
                      value={row.email_subject}
                      maxLength={140}
                      disabled={!row.include}
                      onChange={(e) => updateFeeRow(row.student_id, { email_subject: e.currentTarget.value })}
                    />
                    <div className={styles.feeField}>
                      <Textarea
                        label="Email body"
                        value={row.email}
                        maxLength={4000}
                        minRows={4}
                        disabled={!row.include}
                        onChange={(e) => updateFeeRow(row.student_id, { email: e.currentTarget.value })}
                      />
                      <span className={styles.feeCount}>{row.email.length}/4000</span>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          <Group justify="space-between" align="center">
            <Text size="xs" c="dimmed">
              {feeSending ? 'Sending…' : `${feeSelected} of ${feeRows.length} selected`}
            </Text>
            <Group gap="sm">
              <Button variant="ghost" icon={Download} onClick={exportFeeCsv} disabled={!feeSelected}>
                CSV
              </Button>
              <Button variant="ghost" onClick={() => setFeeOpen(false)} disabled={feeSending}>
                Cancel
              </Button>
              <Button
                icon={feeChannel === 'sms' ? MessageSquare : Mail}
                onClick={sendFeeReminders}
                loading={feeSending}
                disabled={!feeSelected || (!feeProviders.sms && !feeProviders.email)}
              >
                Send {feeSelected} reminder{feeSelected === 1 ? '' : 's'}
              </Button>
            </Group>
          </Group>
        </Stack>
      </Modal>
    </div>
  );
}
