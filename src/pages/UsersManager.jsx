import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ActionIcon, Alert, Group, Loader, Paper, Select, Text, TextInput,
} from '@mantine/core';
import {
  IconUserPlus as UserPlus, IconKey as KeyRound, IconShieldCheck as ShieldCheck,
  IconLoader2 as Loader2, IconShieldOff as ShieldOff, IconShieldExclamation as ShieldAlert,
  IconUserCog as UserCog, IconAt as AtSign,
} from '@tabler/icons-react';
import { PageHeader, Button, Reveal, StatusBadge } from '../components/ui';
import DataGrid from '../components/DataGrid';
import { API, authFetch } from '../lib/api';
import { onInstitutionChanged } from '../lib/useInstitution';
import classes from './UsersManager.module.css';

const ROLES = ['Admin', 'Developer', 'Lecturer', 'Standard'];
const MANAGE = ['Admin', 'Developer'];

const ROLE_HINT = {
  Admin: 'Full registry control, manages users',
  Developer: 'Registry control, manages users',
  Lecturer: 'Enters scores, views reports',
  Standard: 'Read-only access',
};

// FastAPI errors arrive as JSON body {detail}; fall back to the raw text, then to a canned line.
const mfaError = async (r, fallback) => {
  const raw = await r.text().catch(() => '');
  try {
    const detail = JSON.parse(raw)?.detail;
    if (typeof detail === 'string' && detail) return detail;
  } catch { /* not JSON */ }
  return raw || fallback;
};

// Exported so the Account page can render the same self-service card —
// two-factor sign-in belongs to every role, not just user managers.
export function MfaCard() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(null); // {enabled, enrolling} — null until loaded
  const [setup, setSetup] = useState(null); // {secret, qr} while enrolment is on screen
  const [code, setCode] = useState('');
  const [disableOpen, setDisableOpen] = useState(false);

  const load = async () => {
    try {
      const r = await authFetch(`${API}/api/auth/mfa/status`);
      if (!r.ok) { setError(await mfaError(r, 'Could not load your two-factor status.')); return; }
      const s = await r.json();
      setStatus({ enabled: !!s.enabled, enrolling: !!s.enrolling });
    } catch {
      setError('Could not reach the server.');
    }
  };
  useEffect(() => { queueMicrotask(load); }, []);

  const post = async (path, body, fallback) => {
    if (busy) return null;
    setBusy(true); setError('');
    try {
      const r = await authFetch(`${API}/api/auth/mfa/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
      });
      if (!r.ok) { setError(await mfaError(r, fallback)); return null; }
      return await r.json().catch(() => ({}));
    } catch {
      setError('Could not reach the server.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  // Enable → the backend returns the QR as a data-URL plus the secret for manual entry.
  const startSetup = async () => {
    setDisableOpen(false); setCode('');
    const data = await post('setup', null, 'Could not start two-factor sign-in setup.');
    if (data) setSetup(data);
  };

  const activate = async () => {
    const data = await post('activate', { code: code.trim() }, 'Could not verify that code.');
    if (!data) return;
    setCode(''); setSetup(null);
    load(); // re-fetches status → the enabled state below
  };

  const turnOff = async () => {
    const data = await post('off', { code: code.trim() }, 'Could not disable two-factor sign-in.');
    if (!data) return;
    setCode(''); setDisableOpen(false);
    load();
  };

  const codeField = (props = {}) => (
    <TextInput
      classNames={{ input: classes.codeInput }}
      inputMode="numeric"
      placeholder="______"
      maxLength={6}
      value={code}
      onChange={(e) => setCode(String(e?.target?.value ?? e).replace(/[^\d]/g, ''))}
      {...props}
    />
  );

  let body;
  if (!status) {
    body = error ? (
      <Text size="sm" c="red">{error}</Text>
    ) : (
      <Group gap="xs">
        <Loader size="sm" color="seal" />
        <Text size="sm" c="dimmed">Checking your two-factor status…</Text>
      </Group>
    );
  } else if (status.enabled) {
    body = (
      <>
        <h3 className={classes.mfaTitle}>
          Two-factor sign-in <span className={classes.enabledStamp}>Enabled</span>
        </h3>
        <p className={classes.mfaCopy}>
          You sign in with your password and a 6-digit code from your authenticator app.
        </p>
        {!disableOpen ? (
          <Button variant="ghost" icon={ShieldOff} onClick={() => { setDisableOpen(true); setCode(''); }}>
            Disable two-factor sign-in
          </Button>
        ) : (
          <div className={classes.mfaNarrow}>
            <label className={classes.fieldLabel}>Confirm a current code to disable</label>
            {codeField({ autoFocus: true })}
            <Group gap="xs" mt="sm">
              <Button icon={busy ? Loader2 : ShieldOff} onClick={turnOff} disabled={busy || code.length !== 6}>
                {busy ? 'Disabling…' : 'Turn off'}
              </Button>
              <Button variant="ghost" onClick={() => { setDisableOpen(false); setCode(''); setError(''); }}>Cancel</Button>
            </Group>
          </div>
        )}
      </>
    );
  } else if (setup) {
    body = (
      <>
        <h3 className={classes.mfaTitle}>Scan and confirm</h3>
        <p className={classes.mfaCopy}>
          Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy)
          — or enter the secret by hand — then enter the current 6-digit code below.
        </p>
        <div className={classes.qrStack}>
          <img src={setup.qr} alt="Authenticator QR code" className={classes.qrImage} />
          <div className={classes.secretWrap}>
            <p className={classes.secretLabel}>Secret (for manual entry)</p>
            <p className={classes.secretValue}>{setup.secret}</p>
          </div>
          <div className={classes.mfaNarrow}>
            {codeField({ autoFocus: true })}
          </div>
        </div>
        <Group gap="xs" mt="md">
          <Button icon={busy ? Loader2 : ShieldCheck} onClick={activate} disabled={busy || code.length !== 6}>
            {busy ? 'Verifying…' : 'Verify code'}
          </Button>
          <Button variant="ghost" onClick={() => { setSetup(null); setCode(''); setError(''); }}>Cancel</Button>
        </Group>
      </>
    );
  } else if (status.enrolling) {
    body = (
      <>
        <h3 className={classes.mfaTitle}>Finish setting up two-factor sign-in</h3>
        <p className={classes.mfaCopy}>
          An enrolment is already in progress from an earlier setup. Enter the current 6-digit code from your
          authenticator app to switch it on. (Not set up yet? Re-run enable below.)
        </p>
        <div className={classes.mfaNarrow}>
          {codeField()}
        </div>
        <Group gap="xs" mt="md">
          <Button icon={busy ? Loader2 : ShieldCheck} onClick={activate} disabled={busy || code.length !== 6}>
            {busy ? 'Verifying…' : 'Verify code'}
          </Button>
          <Button variant="ghost" onClick={startSetup}>Re-scan the QR code</Button>
        </Group>
      </>
    );
  } else {
    body = (
      <>
        <h3 className={classes.mfaTitle}>Two-factor sign-in</h3>
        <p className={classes.mfaCopy}>
          Two-factor sign-in is off. Enable it to add an extra layer of security: after your password,
          sign-in asks for a code from an authenticator app.
        </p>
        <Button icon={busy ? Loader2 : ShieldCheck} onClick={startSetup} disabled={busy}>
          {busy ? 'Preparing…' : 'Enable two-factor sign-in'}
        </Button>
      </>
    );
  }

  return (
    <Reveal>
      <Paper withBorder radius="lg" p="lg" mb="md">
        <Group align="flex-start" gap="md" wrap="nowrap">
          <ShieldCheck size={24} className={status?.enabled ? classes.shieldOn : classes.shieldOff} />
          <div>{body}</div>
        </Group>
        {error && (
          <Alert color="red" variant="light" radius="sm" mt="md" className={classes.mfaError}>
            {error}
          </Alert>
        )}
      </Paper>
    </Reveal>
  );
}

export default function UsersManager({ myRole, myUsername }) {
  const [users, setUsers] = useState(null);
  const [loadFail, setLoadFail] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', role: 'Lecturer', email: '' });
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState(null);
  const [resetFor, setResetFor] = useState(null);
  const [resetPw, setResetPw] = useState('');
  const [emailFor, setEmailFor] = useState(null);
  const [emailDraft, setEmailDraft] = useState('');
  const canManage = myRole && MANAGE.includes(myRole);
  const reduce = useReducedMotion();

  const load = async () => {
    setLoadFail(false);
    try {
      const r = await authFetch(`${API}/api/users`);
      if (!r.ok) { setLoadFail(true); setUsers([]); return; }
      setUsers(await r.json());
    } catch {
      setLoadFail(true); setUsers([]);
    }
  };
  useEffect(() => { load(); return onInstitutionChanged(load); }, []);

  const post = async (path, body, busyKey, after) => {
    setBusy(busyKey); setNote(null);
    try {
      const r = await authFetch(`${API}/api/users/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) {
        // detail is usually a string, but FastAPI validation errors arrive as
        // an array — never render that raw (an object child crashes React)
        setNote({ bad: true, text: typeof data.detail === 'string' && data.detail ? data.detail : 'Action failed' });
        return;
      }
      setNote({ ok: true, text: data.username ? `${data.username} updated.` : 'Done.' });
      after?.();
      await load();
    } catch { setNote({ bad: true, text: 'Action failed' }); }
    finally { setBusy(null); }
  };

  const add = (e) => {
    e.preventDefault();
    // email is optional — only sent when the manager filled one in
    const body = { ...form };
    if (form.email.trim()) body.email = form.email.trim();
    else delete body.email;
    post('add', body, 'add', () => setForm({ username: '', password: '', role: 'Lecturer', email: '' }));
  };

  const columns = [
    {
      field: 'username',
      headerName: 'Username',
      flex: 1.4,
      minWidth: 190,
      cellRenderer: (p) => (
        <div>
          <div className={classes.username}>{p.data.username}</div>
          <div className={classes.roleHint}>{ROLE_HINT[p.data.role] || ''}</div>
        </div>
      ),
    },
    {
      field: 'email',
      headerName: 'Email',
      flex: 1.2,
      minWidth: 190,
      cellRenderer: (p) => <span className={classes.email}>{p.value || '—'}</span>,
    },
    {
      field: 'role',
      headerName: 'Role',
      width: 160,
      cellRenderer: (p) => (canManage ? (
        <Select
          value={p.data.role}
          onChange={(value) => {
            if (value) post('role', { username: p.data.username, role: value }, `role-${p.data.username}`);
          }}
          disabled={busy === `role-${p.data.username}` || p.data.username === myUsername}
          title={p.data.username === myUsername ? 'You cannot change your own role' : ''}
          data={ROLES.map((r) => ({ value: r, label: r }))}
          allowDeselect={false}
          size="xs"
          aria-label={`Role for ${p.data.username}`}
        />
      ) : <span className={classes.email}>{p.data.role}</span>),
    },
    {
      field: 'is_active',
      headerName: 'Status',
      width: 140,
      cellRenderer: (p) => (
        <StatusBadge tone={p.data.is_active ? 'success' : 'danger'}>
          {p.data.is_active ? 'Active' : 'Deactivated'}
        </StatusBadge>
      ),
    },
    {
      field: 'last_login',
      headerName: 'Last sign-in',
      minWidth: 200,
      cellRenderer: (p) => (
        <span className={classes.email}>
          {p.data.last_login ? new Date(p.data.last_login).toLocaleString() : 'Never'}
        </span>
      ),
    },
  ];

  if (canManage) {
    columns.push({
      headerName: 'Actions',
      pinned: 'right',
      headerClass: 'jp-actions-header',
      flex: 0,
      sortable: false,
      resizable: false,
      width: 132,
      minWidth: 132,
      cellRenderer: (p) => {
        const u = p.data;
        return (
          <Group gap={4} justify="flex-end" wrap="nowrap">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={`Reset password for ${u.username}`}
              title="Reset password"
              onClick={() => { setResetFor(u.username); setResetPw(''); setEmailFor(null); }}
              disabled={busy?.startsWith('reset')}
            >
              <KeyRound size={15} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={`Reset email for ${u.username}`}
              title="Reset email"
              onClick={() => { setEmailFor(u.username); setEmailDraft(u.email || ''); setResetFor(null); }}
              disabled={busy?.startsWith('email-')}
            >
              <AtSign size={15} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color={u.is_active ? 'red' : 'green'}
              aria-label={`${u.is_active ? 'Deactivate' : 'Activate'} ${u.username}`}
              title={u.username === myUsername ? 'You cannot deactivate yourself' : (u.is_active ? 'Deactivate account' : 'Activate account')}
              onClick={() => post('toggle', { username: u.username }, `toggle-${u.username}`)}
              disabled={busy === `toggle-${u.username}` || u.username === myUsername}
            >
              {u.is_active ? <ShieldOff size={15} /> : <ShieldCheck size={15} />}
            </ActionIcon>
          </Group>
        );
      },
    });
  }

  return (
    <div>
      <PageHeader
        eyebrow="Registry"
        title="User accounts"
        subtitle="The people at your institution who work with records. Accounts live strictly inside your university's database — no other institution exists as far as this list is concerned."
      />

      <MfaCard />

      {note && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Alert
            color={note.ok ? 'green' : 'red'}
            variant="light"
            radius="md"
            mb="md"
            icon={note.ok ? <ShieldCheck size={17} /> : <ShieldAlert size={17} />}
            className={classes.noteText}
          >
            {note.text}
          </Alert>
        </motion.div>
      )}

      {users === null ? (
        <Group gap="xs" className={classes.loading}>
          <Loader size="sm" color="seal" />
          <Text size="sm" c="dimmed">Loading…</Text>
        </Group>
      ) : loadFail ? (
        <Alert color="red" variant="light" radius="md">
          Could not reach the server. Check your connection and reload the page.
        </Alert>
      ) : (
        <>
          {/* accounts table */}
          <Reveal>
            <Paper withBorder radius="lg" className={classes.gridWrap}>
              <DataGrid
                height={520}
                rowData={users}
                columnDefs={columns}
                emptyTitle="No accounts yet"
                emptyHint="Add a staff account to get started."
              />
            </Paper>
          </Reveal>

          {/* password reset drawer */}
          {canManage && resetFor && (
            <Reveal>
              <form
                onSubmit={(e) => { e.preventDefault(); post('reset', { username: resetFor, new_password: resetPw }, `reset-${resetFor}`, () => setResetFor(null)); }}
                className={classes.drawer}
              >
                <h3 className={classes.drawerTitle}>Reset password — <span className={classes.mono}>{resetFor}</span></h3>
                <p className={classes.drawerCopy}>The user signs in with the new password immediately.</p>
                <Group gap="sm" className={classes.drawerRow} align="center">
                  <TextInput
                    type="password"
                    placeholder="New password (8+ characters)"
                    value={resetPw}
                    onChange={(e) => setResetPw(e?.target?.value ?? e)}
                    autoComplete="new-password"
                    className={classes.drawerInput}
                  />
                  <Button type="submit" icon={KeyRound} disabled={resetPw.length < 8 || busy === `reset-${resetFor}`}>
                    {busy === `reset-${resetFor}` ? 'Saving…' : 'Set password'}
                  </Button>
                  <Button variant="ghost" onClick={() => setResetFor(null)}>Cancel</Button>
                </Group>
              </form>
            </Reveal>
          )}

          {/* reset-address drawer — the address forgot-password emails go to */}
          {canManage && emailFor && (
            <Reveal>
              <form
                onSubmit={(e) => { e.preventDefault(); post('email', { username: emailFor, email: emailDraft.trim() }, `email-${emailFor}`, () => setEmailFor(null)); }}
                className={classes.drawer}
              >
                <h3 className={classes.drawerTitle}>Reset email — <span className={classes.mono}>{emailFor}</span></h3>
                <p className={classes.drawerCopy}>
                  The address "Forgot password?" sends a reset link to. Users set their own on My account; as a manager you can record or correct it here.
                </p>
                <Group gap="sm" className={classes.drawerRow} align="center">
                  <TextInput
                    type="email"
                    placeholder="name@school.edu.ng"
                    value={emailDraft}
                    onChange={(e) => setEmailDraft(e?.target?.value ?? e)}
                    autoComplete="off"
                    className={classes.drawerInput}
                  />
                  <Button type="submit" icon={busy === `email-${emailFor}` ? Loader2 : AtSign} disabled={!emailDraft.trim() || busy === `email-${emailFor}`}>
                    {busy === `email-${emailFor}` ? 'Saving…' : 'Save email'}
                  </Button>
                  <Button variant="ghost" onClick={() => setEmailFor(null)}>Cancel</Button>
                </Group>
              </form>
            </Reveal>
          )}

          {/* add staff */}
          {canManage && (
            <Reveal>
              <form onSubmit={add} className={classes.addForm}>
                <Group gap={10} mb={4} wrap="nowrap">
                  <UserPlus size={17} className={classes.addIcon} />
                  <h3 className={classes.drawerTitle}>Add a staff account</h3>
                </Group>
                <p className={classes.addCopy}>
                  Give the account to one person and the role that matches their duties.
                  Deactivated accounts cannot sign in. The email is optional — it is where
                  a "Forgot password?" reset link is sent.
                </p>
                <div className={classes.addGrid}>
                  <div>
                    <label className={classes.fieldLabel}>Username</label>
                    <TextInput
                      placeholder="e.g. mrs_adeoye"
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e?.target?.value ?? e })}
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <label className={classes.fieldLabel}>Password</label>
                    <TextInput
                      type="password"
                      placeholder="8+ characters"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e?.target?.value ?? e })}
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <label className={classes.fieldLabel}>Email (optional)</label>
                    <TextInput
                      type="email"
                      placeholder="name@school.edu.ng"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e?.target?.value ?? e })}
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <label className={classes.fieldLabel}>Role</label>
                    <Select
                      value={form.role}
                      onChange={(value) => setForm({ ...form, role: value })}
                      data={ROLES.map((r) => ({ value: r, label: r }))}
                      allowDeselect={false}
                      aria-label="Role"
                    />
                  </div>
                  <div className={classes.addBtnWrap}>
                    <Button type="submit" icon={busy === 'add' ? Loader2 : UserPlus} disabled={busy === 'add'}>
                      {busy === 'add' ? 'Creating…' : 'Create account'}
                    </Button>
                  </div>
                </div>
              </form>
            </Reveal>
          )}

          {!canManage && (
            <p className={classes.footerNote}>
              <UserCog size={13} /> Ask your registry administrator for account changes.
            </p>
          )}
        </>
      )}
    </div>
  );
}
