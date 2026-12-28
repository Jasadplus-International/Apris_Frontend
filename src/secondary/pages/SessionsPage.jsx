import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Alert, Badge, Button as MButton, Group, Paper, SimpleGrid, Stack, Text, TextInput,
} from '@mantine/core';
import {
  IconCalendarEvent as CalendarRange, IconPlus as Plus, IconPlayerPlay as Play,
  IconFlag as Flag, IconCircleCheck as CheckCircle2, IconPencil as Pencil,
} from '@tabler/icons-react';
import { PageHeader, Button, Spinner, EmptyState, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import classes from './SessionsPage.module.css';

/**
 * Sessions & Terms — the academic calendar: create sessions (three terms are
 * opened automatically), activate one, and carry the current term forward.
 */
export default function SessionsPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const reduce = useReducedMotion();
  const [sessions, setSessions] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [dateTerm, setDateTerm] = useState(null); // term being edited
  const [dateForm, setDateForm] = useState({ start_date: '', end_date: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/sessions`);
      if (r.ok) setSessions(await r.json());
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const createSession = async (e) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/sessions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_name: name.trim(), is_active: false }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Could not create the session.' });
      else { setBanner({ kind: 'ok', text: 'Session created with Terms 1–3. Activate it when you are ready, then open a term.' }); setName(''); }
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const termAction = async (termId, body) => {
    if (busy) return;
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/terms/${termId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'The change was refused.' });
      else setBanner({ kind: 'ok', text: 'Saved.' });
      load();
    } finally { setBusy(false); }
  };

  const activate = async (sessionId) => {
    if (busy) return;
    const target = sessions.find((s) => String(s.id) === String(sessionId));
    if (!window.confirm(`Activate ${target?.session_name || 'this session'}? It becomes the school's working session; marks and attendance default to its current term.`)) return;
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/sessions/${sessionId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: true }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Could not activate the session.' });
      else setBanner({ kind: 'ok', text: 'Session activated.' });
      load();
    } finally { setBusy(false); }
  };

  const openDates = (t) => {
    setDateTerm(t);
    setDateForm({ start_date: t.start_date || '', end_date: t.end_date || '' });
  };

  const saveDates = async (e) => {
    e.preventDefault();
    if (!dateTerm || busy) return;
    if (dateForm.start_date && dateForm.end_date && dateForm.end_date < dateForm.start_date) {
      setBanner({ kind: 'err', text: 'The end date cannot fall before the start date.' });
      return;
    }
    setBusy(true); setBanner(null);
    try {
      const r = await authFetch(`${API}/api/secondary/terms/${dateTerm.id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dateForm),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Could not save the dates.' }); return; }
      setBanner({ kind: 'ok', text: `Term ${dateTerm.term_number} dates saved — attendance and report cards use this span.` });
      setDateTerm(null);
      await load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner label="Loading the calendar…" />;

  return (
    <div>
      <PageHeader
        eyebrow="Academics · Calendar"
        title="Sessions & Terms"
        subtitle="One active session, one current term — every mark, report card and verdict keys off this."
        actions={isAdmin && (
          <form onSubmit={createSession} className={classes.createForm}>
            <TextInput
              placeholder="e.g. 2026/2027"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="New session name"
              className={classes.nameInput}
            />
            <Button type="submit" icon={Plus} disabled={busy || name.trim().length < 3}>Create session</Button>
          </form>
        )}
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

      {sessions.length === 0 ? (
        <EmptyState icon={CalendarRange} title="No sessions yet"
          hint="Create the school's first session above - Terms 1 to 3 open automatically." />
      ) : (
        <Stack gap="md">
          {sessions.map((s, i) => (
            <motion.div key={s.id}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : Math.min(i * 0.05, 0.4), ease: [0.22, 1, 0.36, 1] }}
            >
              <Paper withBorder p="lg" radius="lg" className={s.is_active ? classes.sessionActive : undefined}>
                <Group gap="sm" wrap="wrap">
                  <Text className={classes.sessionName}>{s.session_name}</Text>
                  {s.is_active && (
                    <Badge
                      leftSection={<Play size={10} />}
                      radius="xl"
                      className={classes.activeBadge}
                    >
                      Active session
                    </Badge>
                  )}
                  {!s.is_active && isAdmin && (
                    <Button variant="ghost" icon={Play} onClick={() => activate(s.id)} disabled={busy}>
                      Activate
                    </Button>
                  )}
                </Group>
                <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm" mt="md">
                  {s.terms.map((t) => (
                    <Paper
                      key={t.id}
                      withBorder
                      p="sm"
                      radius="md"
                      className={`${classes.term} ${t.is_current ? classes.termCurrent : ''}`}
                    >
                      <Group gap={8}>
                        <Text className={classes.termName}>Term {t.term_number}</Text>
                        {t.is_current && (
                          <Badge radius="xl" className={classes.currentBadge} size="xs">
                            current
                          </Badge>
                        )}
                        {t.result_published && (
                          <Badge radius="xl" variant="default" size="xs">
                            published
                          </Badge>
                        )}
                      </Group>
                      <Text className={classes.termDates}>
                        {t.start_date ? `${t.start_date} - ${t.end_date || '…'}` : 'no dates set'}
                      </Text>
                      {isAdmin && (
                        <Group gap={8} mt={10}>
                          <MButton
                            variant="transparent"
                            size="compact-xs"
                            px={0}
                            color="gray"
                            className={classes.mutedLink}
                            leftSection={<Pencil size={12} />}
                            onClick={() => openDates(t)}
                          >
                            Edit dates
                          </MButton>
                          {!t.is_current && !t.result_published && (
                            <MButton
                              variant="transparent"
                              size="compact-xs"
                              px={0}
                              className={classes.accentLink}
                              leftSection={<Flag size={12} />}
                              onClick={() => {
                                if (window.confirm(`Make Term ${t.term_number} the current term? Marks and attendance will default to it.`)) {
                                  termAction(t.id, { is_current: true });
                                }
                              }}
                            >
                              Make current
                            </MButton>
                          )}
                          {t.is_current && (
                            <MButton
                              variant="transparent"
                              size="compact-xs"
                              px={0}
                              color="gray"
                              className={classes.mutedLink}
                              leftSection={<CheckCircle2 size={12} />}
                              onClick={() => {
                                if (window.confirm(`End Term ${t.term_number}? No term will be current until you open the next one.`)) {
                                  termAction(t.id, { is_current: false });
                                }
                              }}
                            >
                              End term
                            </MButton>
                          )}
                        </Group>
                      )}
                    </Paper>
                  ))}
                </SimpleGrid>
              </Paper>
            </motion.div>
          ))}
        </Stack>
      )}

      <Modal
        open={!!dateTerm}
        onClose={() => setDateTerm(null)}
        title={dateTerm ? `Term ${dateTerm.term_number} dates` : 'Term dates'}
      >
        <form onSubmit={saveDates}>
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              Attendance totals and the report card use this span. Set both dates before teachers
              start marking the register.
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                type="date"
                label="Term starts"
                value={dateForm.start_date}
                onChange={(e) => setDateForm({ ...dateForm, start_date: e.target.value })}
              />
              <TextInput
                type="date"
                label="Term ends"
                value={dateForm.end_date}
                onChange={(e) => setDateForm({ ...dateForm, end_date: e.target.value })}
              />
            </SimpleGrid>
            <Group justify="flex-end" gap="sm">
              <Button type="button" variant="ghost" onClick={() => setDateTerm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy || (!dateForm.start_date && !dateForm.end_date)}>
                Save dates
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </div>
  );
}
