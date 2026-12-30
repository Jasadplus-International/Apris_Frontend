import { useState } from 'react';
import {
  Alert, Badge, Group, Paper, PasswordInput, Stack, Text,
} from '@mantine/core';
import {
  IconKey as KeyRound,
  IconShieldCheck as ShieldCheck,
  IconShieldExclamation as ShieldAlert,
  IconUserCircle as UserCircle,
} from '@tabler/icons-react';
import { PageHeader, Button, Reveal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './AccountPage.module.css';

// The server's JSON {detail} message is shown verbatim: it is written for the
// person signing in, not for a developer.
const errText = async (r, fallback) => {
  const raw = await r.text().catch(() => '');
  try {
    const d = JSON.parse(raw)?.detail;
    if (typeof d === 'string' && d) return d;
  } catch { /* not JSON */ }
  return raw || fallback;
};

function currentUsername() {
  try {
    const token = localStorage.getItem('arpis_token');
    if (!token) return '';
    return JSON.parse(atob(token.split('.')[1])).sub || '';
  } catch { return ''; }
}

/**
 * Change-password card, shared by the Account page and the first-sign-in gate.
 * On success the server issues a fresh token without the "must change" claim;
 * it replaces the stored one so the rest of the portal opens immediately.
 */
export function ChangePasswordCard({ forced = false, onChanged }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setNote(null);
    if (next.length < 8) {
      setNote({ bad: true, text: 'The new password needs at least 8 characters.' });
      return;
    }
    if (next !== confirm) {
      setNote({ bad: true, text: 'The two new passwords do not match.' });
      return;
    }
    if (next === current) {
      setNote({ bad: true, text: 'Choose a password different from your current one.' });
      return;
    }
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/auth/secondary/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current, next }),
      });
      if (!r.ok) {
        setNote({ bad: true, text: await errText(r, 'Could not change your password.') });
        return;
      }
      const data = await r.json().catch(() => null);
      try {
        if (data?.access_token) localStorage.setItem('arpis_token', data.access_token);
        localStorage.removeItem('arpis_must_change_password');
      } catch { /* storage unavailable */ }
      setCurrent(''); setNext(''); setConfirm('');
      setNote({ ok: true, text: 'Your password has been changed.' });
      onChanged?.();
    } catch {
      setNote({ bad: true, text: 'We can’t reach the school server right now. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = current && next.length >= 8 && next === confirm;

  return (
    <form onSubmit={submit}>
      {forced && (
        <Alert color="blue" variant="light" radius="md" mb="md" icon={<KeyRound size={16} />}>
          <Text size="sm">
            This is your first sign-in. Choose your own password before opening the school records —
            only you should know it.
          </Text>
        </Alert>
      )}
      <Stack gap="sm">
        <PasswordInput
          label="Current password"
          placeholder="The password you just signed in with"
          value={current}
          onChange={(e) => setCurrent(e.currentTarget.value)}
          autoComplete="current-password"
          required
        />
        <PasswordInput
          label="New password"
          placeholder="8+ characters"
          value={next}
          onChange={(e) => setNext(e.currentTarget.value)}
          autoComplete="new-password"
          required
        />
        <PasswordInput
          label="Confirm new password"
          placeholder="Type it again"
          value={confirm}
          onChange={(e) => setConfirm(e.currentTarget.value)}
          autoComplete="new-password"
          required
        />
      </Stack>
      <Group mt="md">
        <Button type="submit" icon={KeyRound} disabled={!canSubmit || busy} loading={busy}>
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
        >
          {note.text}
        </Alert>
      )}
    </form>
  );
}

/** Every school role's own sign-in details. */
export default function AccountPage({ myRole }) {
  return (
    <div>
      <PageHeader
        eyebrow="Records · Account"
        title="My account"
        subtitle="Your own sign-in details for this school. Your administrator never needs your password."
      />

      <Group gap="sm" className={styles.identity}>
        <UserCircle size={20} className={styles.identityIcon} />
        <span className={styles.identityUser}>{currentUsername() || '—'}</span>
        <Badge variant="light" color="blue" size="sm">
          {myRole === 'SchoolAdmin' ? 'School Administrator' : myRole || 'Account'}
        </Badge>
      </Group>

      <Reveal>
        <Paper withBorder radius="lg" p="lg" className={styles.card}>
          <Group gap={10} mb={4} wrap="nowrap">
            <KeyRound size={17} className={styles.cardIcon} />
            <h3 className={styles.cardTitle}>Change password</h3>
          </Group>
          <p className={styles.cardCopy}>
            Confirm your current password, then choose a new one (8+ characters).
          </p>
          <ChangePasswordCard />
        </Paper>
      </Reveal>
    </div>
  );
}
