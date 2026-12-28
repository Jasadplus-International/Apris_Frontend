import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Alert, Badge, Group, Loader, Paper, Text,
} from '@mantine/core';
import {
  IconCircleCheck as CheckCircle2, IconCircleX as XCircle, IconLoader2 as Loader2,
  IconShieldCheck as ShieldCheck, IconInbox as Inbox, IconRefresh as RefreshCw,
} from '@tabler/icons-react';
import { PageHeader, Button, EmptyState } from '../components/ui';
import { API, authFetch } from '../lib/api';
import classes from './Approvals.module.css';

export default function Approvals() {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState(null);
  const busyRef = useRef(null); // lets the poll pause while a row action runs
  const reduce = useReducedMotion();

  const load = async () => {
    try {
      const r = await authFetch(`${API}/api/database/pending`);
      setPending(r.ok ? await r.json() : []);
    } catch {
      setPending([]);
    }
  };
  useEffect(() => {
    load();
    // keep the queue fresh; paused while an approve/reject action is in flight
    const t = setInterval(() => { if (busyRef.current === null) load(); }, 15000);
    return () => clearInterval(t);
  }, []);

  const act = async (code, approve) => {
    setBusy(code); busyRef.current = code; setNote(null);
    try {
      const r = await authFetch(`${API}/api/database/${approve ? 'approve' : 'reject'}/${code}`, { method: 'POST' });
      const data = r.ok ? await r.json() : { detail: 'Action failed' };
      if (!r.ok) setNote(data.detail);
      else setNote({
        ok: true,
        text: approve
          ? `${data.display_name} approved — their registry admin can now sign in.`
          : `${code} rejected and the provisioned database removed.`,
      });
      await load();
    } catch { setNote('Action failed'); }
    finally { busyRef.current = null; setBusy(null); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Platform operator"
        title="Institution approvals"
        subtitle="Self-service registrations awaiting JasadPlus approval. Approving activates the provisioned database and admin login; rejecting removes the provisioned copy."
        actions={
          <Button variant="ghost" icon={RefreshCw} onClick={load} disabled={!!busy}>
            Refresh
          </Button>
        }
      />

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
            icon={note.ok ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
            className={classes.noteText}
          >
            {note.text}
          </Alert>
        </motion.div>
      )}

      {pending === null ? (
        <Group gap="xs" className={classes.loading}>
          <Loader size="sm" color="seal" />
          <Text size="sm" c="dimmed">Loading…</Text>
        </Group>
      ) : pending.length === 0 ? (
        <Paper withBorder radius="lg" p="xl">
          <EmptyState
            icon={Inbox}
            title="No pending registrations — any new institution that signs up appears here."
          />
        </Paper>
      ) : (
        <div className={classes.list}>
          {pending.map((p) => (
            <motion.div
              key={p.code}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Paper withBorder radius="lg" p="lg" className={classes.card}>
                <div className={classes.cardMain}>
                  <div className={classes.cardName}>
                    {p.display_name}
                    <Badge
                      variant="light"
                      size="xs"
                      radius="xl"
                      color={p.product === 'secondary' ? 'red' : 'blue'}
                      className={classes.productBadge}
                    >
                      {p.product === 'secondary' ? 'ARPIS Secondary' : 'ARPIS University'}
                    </Badge>
                  </div>
                  <div className={classes.cardMeta}>
                    <span className={classes.metaMono}>{p.code}</span>
                    <span>admin: <span className={classes.adminUser}>{p.admin_username}</span></span>
                    {p.contact_email && <span>{p.contact_email}</span>}
                  </div>
                </div>
                <div className={classes.actions}>
                  <Button
                    onClick={() => act(p.code, true)}
                    icon={busy === p.code ? Loader2 : CheckCircle2}
                    disabled={!!busy}
                    className={busy === p.code ? classes.pulse : ''}
                  >
                    {busy === p.code ? 'Approving…' : 'Approve'}
                  </Button>
                  <Button variant="ghost" onClick={() => act(p.code, false)} icon={XCircle} disabled={!!busy}>
                    Reject
                  </Button>
                </div>
              </Paper>
            </motion.div>
          ))}
        </div>
      )}

      <p className={classes.footer}>
        <ShieldCheck size={13} className={classes.footerIcon} />
        Approved institutions are isolated: separate database, separate login accounts, invisible to every other university.
      </p>
    </div>
  );
}
