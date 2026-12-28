import { useState } from 'react';
import { Alert, Badge, Group, Paper, SimpleGrid, TextInput } from '@mantine/core';
import {
  IconKey as KeyRound, IconLoader2 as Loader2, IconShieldExclamation as ShieldAlert,
  IconShieldCheck as ShieldCheck, IconUserCircle as UserCircle,
} from '@tabler/icons-react';
import { PageHeader, Button, Reveal } from '../components/ui';
import { MfaCard } from './UsersManager';
import { API, authFetch } from '../lib/api';
import classes from './Account.module.css';

// FastAPI errors arrive as JSON body {detail} — keep its message verbatim
// (401 "That current password is not correct.", the 8-char 400, and the
// SUPERADMIN operator 400 whose password lives in server config).
const errText = async (r, fallback) => {
  const raw = await r.text().catch(() => '');
  try {
    const d = JSON.parse(raw)?.detail;
    if (typeof d === 'string' && d) return d;
  } catch { /* not JSON */ }
  return raw || fallback;
};

// Self-service page, mounted for every university role: change your own
// password and manage your own two-factor sign-in. Receives myRole/myUsername
// from App exactly as UsersManager does.
export default function Account({ myRole, myUsername }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setNote(null);
    if (next.length < 8) { setNote({ bad: true, text: 'The new password needs at least 8 characters.' }); return; }
    if (next !== confirm) { setNote({ bad: true, text: 'The two new passwords do not match.' }); return; }
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current, next }),
      });
      if (!r.ok) { setNote({ bad: true, text: await errText(r, 'Could not change your password.') }); return; }
      setNote({ ok: true, text: 'Your password has been changed — use it at your next sign-in.' });
      setCurrent(''); setNext(''); setConfirm('');
    } catch {
      setNote({ bad: true, text: 'We can’t reach the server right now. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = current && next.length >= 8 && next === confirm;

  return (
    <div>
      <PageHeader
        eyebrow="Registry"
        title="My account"
        subtitle="Your own sign-in details: password and two-factor verification."
      />

      {/* who is signed in */}
      <Group gap="sm" className={classes.identity}>
        <UserCircle size={20} className={classes.identityIcon} />
        <span className={classes.identityUser}>{myUsername || '—'}</span>
        <Badge variant="light" color="blue" size="sm">{myRole || 'Account'}</Badge>
      </Group>

      <Reveal>
        <Paper withBorder radius="lg" p="lg" mb="md" className={classes.card}>
          <Group gap={10} mb={4} wrap="nowrap">
            <KeyRound size={17} className={classes.cardIcon} />
            <h3 className={classes.cardTitle}>Change password</h3>
          </Group>
          <p className={classes.cardCopy}>
            Confirm your current password, then choose a new one (8+ characters).
          </p>
          <form onSubmit={submit}>
            <SimpleGrid cols={{ base: 1, md: 3 }} spacing="sm">
              <TextInput
                type="password"
                label="Current password"
                placeholder="Your current password"
                value={current}
                onChange={(e) => setCurrent(e?.target?.value ?? e)}
                autoComplete="current-password"
              />
              <TextInput
                type="password"
                label="New password"
                placeholder="8+ characters"
                value={next}
                onChange={(e) => setNext(e?.target?.value ?? e)}
                autoComplete="new-password"
              />
              <TextInput
                type="password"
                label="Confirm new password"
                placeholder="Type it again"
                value={confirm}
                onChange={(e) => setConfirm(e?.target?.value ?? e)}
                autoComplete="new-password"
              />
            </SimpleGrid>
            <Group mt="md" gap="sm">
              <Button type="submit" icon={busy ? Loader2 : KeyRound} disabled={!canSubmit || busy}>
                {busy ? 'Changing…' : 'Change password'}
              </Button>
            </Group>
            {note && (
              <Alert
                color={note.ok ? 'green' : 'red'}
                variant="light"
                radius="sm"
                mt="md"
                icon={note.ok ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
                className={classes.noteText}
              >
                {note.text}
              </Alert>
            )}
          </form>
        </Paper>
      </Reveal>

      <div className={classes.card}>
        <MfaCard />
      </div>
    </div>
  );
}
