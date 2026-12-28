import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Badge, Group, Paper, Select, SimpleGrid, Stack, Text, TextInput,
} from '@mantine/core';
import {
  IconArrowLeft as ArrowLeft, IconPencil as Pencil, IconUpload as Upload, IconTrash as Trash2,
  IconUser as User, IconSchool as GraduationCap, IconHeartbeat as HeartPulse,
  IconUsersGroup as Users2, IconAward as Award, IconAlertTriangle as AlertTriangle,
  IconKey as KeyRound, IconCopy as Copy, IconShieldCheck as ShieldCheck,
} from '@tabler/icons-react';
import { Button, Modal, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import classes from './StudentProfilePage.module.css';

const STATUS_LABELS = { active: 'Active', graduated: 'Graduated', withdrawn: 'Withdrawn', transferred: 'Transferred' };
const VERDICTS = { promoted: 'Promoted', promoted_on_trial: 'Promoted on trial', advised_to_repeat: 'Advised to repeat' };

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('');
}

function fmtDate(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function Field({ label, value, mono }) {
  return (
    <div>
      <div className={classes.fieldLabel}>{label}</div>
      <div className={`${classes.fieldValue} ${mono ? classes.fieldMono : ''}`}>{value || '—'}</div>
    </div>
  );
}

/**
 * Student profile — the school-portal person page: persistent header with the
 * student's photo, then sectioned records (identity, contact & home, guardian,
 * medical, academic snapshot). Teachers see; the admin edits.
 */
export default function StudentProfilePage({ studentId, myRole, onBack }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [s, setS] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoTick, setPhotoTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [portalBusy, setPortalBusy] = useState('');
  const [creds, setCreds] = useState(null); // {kind, username, password}

  const [photoUrl, setPhotoUrl] = useState(null);
  const [banner, setBanner] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/${studentId}`);
      if (r.ok) setS(await r.json());
      // avatar needs the token too — fetch to a blob URL instead of a bare <img src>
      const pr = await authFetch(`${API}/api/secondary/students/${studentId}/photo?v=${photoTick}`, { cache: 'reload' });
      if (pr.ok) {
        setPhotoUrl(URL.createObjectURL(await pr.blob()));
      } else {
        setPhotoFailed(true);
      }
    } finally { setLoading(false); }
  }, [studentId, photoTick]);

  useEffect(() => { load(); setPhotoFailed(false); }, [load]);

  const openEdit = () => {
    setForm({
      first_name: s.first_name, middle_name: s.middle_name || '', last_name: s.last_name, gender: s.gender || '',
      date_of_birth: s.date_of_birth || '', student_phone: s.student_phone || '', student_email: s.student_email || '',
      home_address: s.home_address || '', state_of_origin: s.state_of_origin || '', lga: s.lga || '',
      blood_group: s.blood_group || '', genotype: s.genotype || '', previous_school: s.previous_school || '',
      house: s.house || '', health_notes: s.health_notes || '',
      guardian_name: s.guardian_name || '', guardian_phone: s.guardian_phone || '', guardian_email: s.guardian_email || '',
      fee_status: s.fee_status || '', status: s.status || 'active',
    });
    setErr('');
    setEditOpen(true);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!String(form.guardian_phone || '').trim()) {
      setErr('A guardian phone number is required — it is the school\'s only route to the parent for SMS and result issues.');
      return;
    }
    setBusy(true); setErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/students/${studentId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setErr(d?.detail || 'Saving failed.'); return; }
      setEditOpen(false);
      load();
    } finally { setBusy(false); }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(png|jpe?g)$/i.test(file.name) && !/^image\/(png|jpeg)$/.test(file.type)) {
      setErr('Only PNG or JPEG photos are accepted.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErr('Photos must be 2 MB or smaller.');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    const r = await authFetch(`${API}/api/secondary/students/${studentId}/photo`, { method: 'PUT', body: fd });
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      setErr(d?.detail || 'The photo could not be uploaded. Please try again.');
      return;
    }
    setBanner({ kind: 'ok', text: 'Photo saved — it prints on the report card.' });
    setPhotoTick((t) => t + 1);
    load();
  };

  const removePhoto = async () => {
    await authFetch(`${API}/api/secondary/students/${studentId}/photo`, { method: 'DELETE' });
    setPhotoFailed(true);
    load();
  };

  const portalAction = async (kind, action) => {
    if (portalBusy) return;
    setPortalBusy(kind + action);
    setBanner(null);
    const base = kind === 'guardian' ? 'guardian-portal' : 'portal';
    try {
      const r = await authFetch(`${API}/api/secondary/students/${studentId}/${base}`, {
        method: action === 'disable' ? 'DELETE' : 'POST',
        headers: action === 'disable' ? undefined : { 'Content-Type': 'application/json' },
        body: action === 'disable' ? undefined : JSON.stringify(kind === 'student' ? { reset: true } : {}),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'The portal action failed.' });
        return;
      }
      if (action === 'disable') {
        setBanner({ kind: 'ok', text: kind === 'guardian'
          ? 'Guardian login disconnected from this student.'
          : 'Student portal login disabled.' });
      } else {
        setCreds({ kind, username: d.username, password: d.password });
      }
      await load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally {
      setPortalBusy('');
    }
  };

  if (loading) return <Spinner label="Loading the student's record…" />;
  if (!s) return <EmptyState icon={User} title="Student not found" hint="The record may have been removed." />;

  const fullName = [s.last_name, s.first_name, s.middle_name].filter(Boolean).join(' ');

  return (
    <div>
      <button type="button" onClick={onBack} className={classes.backBtn}>
        <ArrowLeft size={14} /> Student Registry
      </button>

      {/* ---- persistent person header ---- */}
      <Paper withBorder p="lg" radius="lg" className={classes.profileHeader}>
        <div className={classes.avatarWrap}>
          <div className={classes.avatar}>
            {!photoFailed ? (
              <img src={photoUrl || ''} alt={fullName} className={classes.avatarImg}
                onError={() => setPhotoFailed(true)} />
            ) : (
              <span className={classes.avatarInitials}>{initials(fullName)}</span>
            )}
            {isAdmin && (
              <label className={classes.avatarUpload}>
                <Upload size={11} /> {s.has_photo ? 'change photo' : 'add photo'}
                <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden onChange={uploadPhoto} />
              </label>
            )}
          </div>
        </div>
        <div className={classes.identityMain}>
          <div className={classes.nameRow}>
            <h1 className={classes.fullName}>{fullName}</h1>
            <Badge color={s.status === 'active' ? 'green' : 'yellow'} variant="light" radius="xl" size="sm">
              {STATUS_LABELS[s.status] || s.status}
            </Badge>
            {s.has_portal && (
              <Badge color="gray" variant="default" radius="xl" size="sm">Portal on</Badge>
            )}
            {s.has_guardian_portal && (
              <Badge color="grape" variant="light" radius="xl" size="sm">Guardian linked</Badge>
            )}
            {s.fee_status && (
              <Badge color={s.fee_status === 'paid' ? 'green' : 'yellow'} variant="light" radius="xl" size="sm">
                fees: {s.fee_status === 'paid' ? 'paid' : s.fee_status === 'part_paid' ? 'part-paid' : 'owing'}
              </Badge>
            )}
          </div>
          <div className={classes.metaRow}>
            <span className={classes.metaMono}>{s.admission_number}</span>
            <span className={classes.metaItem}><GraduationCap size={13} /> {s.current_class || 'Not enrolled'} · {s.current_session}</span>
            {s.house && <span className={classes.metaItem}><Award size={13} /> {s.house} house</span>}
          </div>
        </div>
        {isAdmin && (
          <Group gap="sm" className={classes.headerActions}>
            {s.has_photo && (
              <Button variant="ghost" icon={Trash2} onClick={removePhoto}>Remove photo</Button>
            )}
            <Button icon={Pencil} onClick={openEdit}>Edit profile</Button>
          </Group>
        )}
      </Paper>

      {/* documents strip - opens in a new tab with the browser's PDF viewer */}
      <Paper withBorder px="md" py="sm" radius="lg" mt="md" className={classes.documents}>
        <span className={classes.documentsLabel}>Documents</span>
        <button type="button" onClick={async () => {
          const r = await authFetch(`${API}/api/secondary/students/${s.student_id}/transcript.pdf`);
          if (!r.ok) { setBanner({ kind: 'err', text: 'The transcript could not be opened.' }); return; }
          const url = URL.createObjectURL(await r.blob());
          const a = document.createElement('a');
          a.href = url;
          a.download = `transcript_${s.admission_number.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
        }} className={classes.docLink}>
          Transcript
        </button>
        <span className={classes.documentsHint}>PDFs download straight to your computer.</span>
      </Paper>

      {isAdmin && (
        <Paper withBorder p="md" radius="lg" mt="md" className={classes.portalCard}>
          <div className={classes.portalHead}>
            <ShieldCheck size={15} className={classes.portalIcon} />
            <span className={classes.documentsLabel}>Portal access</span>
          </div>
          <div className={classes.portalGrid}>
            <div className={classes.portalItem}>
              <div>
                <div className={classes.portalTitle}>Student login</div>
                <div className={classes.portalMeta}>
                  {s.has_portal ? 'Enabled · username is the admission number' : 'Not enabled'}
                </div>
              </div>
              <Group gap={6}>
                <Button variant="ghost" icon={KeyRound}
                  loading={portalBusy === 'studentenable' || portalBusy === 'studentreset'}
                  onClick={() => portalAction('student', s.has_portal ? 'reset' : 'enable')}>
                  {s.has_portal ? 'New password' : 'Enable login'}
                </Button>
                {s.has_portal && (
                  <Button variant="subtle" onClick={() => portalAction('student', 'disable')}>Disable</Button>
                )}
              </Group>
            </div>
            <div className={classes.portalItem}>
              <div>
                <div className={classes.portalTitle}>Guardian login</div>
                <div className={classes.portalMeta}>
                  {s.has_guardian_portal
                    ? `Linked · ${s.guardian_username}`
                    : 'Not linked — parents cannot see this child online'}
                </div>
              </div>
              <Group gap={6}>
                <Button variant="ghost" icon={KeyRound}
                  loading={portalBusy === 'guardianenable' || portalBusy === 'guardianreset'}
                  onClick={() => portalAction('guardian', s.has_guardian_portal ? 'reset' : 'enable')}>
                  {s.has_guardian_portal ? 'New password' : 'Create guardian login'}
                </Button>
                {s.has_guardian_portal && (
                  <Button variant="subtle" onClick={() => portalAction('guardian', 'disable')}>Disconnect</Button>
                )}
              </Group>
            </div>
          </div>
        </Paper>
      )}
      {banner && (
        <Alert
          mt="md"
          radius="md"
          variant="light"
          color={banner.kind === 'ok' ? 'green' : 'red'}
          withCloseButton={false}
        >
          {banner.text}
        </Alert>
      )}
      {s.health_notes && (
        <Alert
          mt="md"
          radius="md"
          variant="light"
          color="yellow"
          icon={<AlertTriangle size={14} />}
          withCloseButton={false}
        >
          <span><b>Medical note:</b> {s.health_notes}</span>
        </Alert>
      )}

      {/* ---- sectioned records ---- */}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md" mt="lg">
        <Paper withBorder p="lg" radius="lg">
          <h3 className={classes.sectionTitle}>Identity</h3>
          <SimpleGrid cols={2} spacing="sm">
            <Field label="Admission no" value={s.admission_number} mono />
            <Field label="Gender" value={s.gender ? s.gender[0].toUpperCase() + s.gender.slice(1) : null} />
            <Field label="Date of birth" value={fmtDate(s.date_of_birth)} />
            <Field label="Admitted" value={fmtDate(s.admission_date)} />
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="lg" radius="lg">
          <h3 className={classes.sectionTitle}>Contact &amp; home</h3>
          <SimpleGrid cols={2} spacing="sm">
            <Field label="Student phone" value={s.student_phone} mono />
            <Field label="Student email" value={s.student_email} />
            <div className={classes.span2}><Field label="Home address" value={s.home_address} /></div>
            <Field label="State of origin" value={s.state_of_origin} />
            <Field label="LGA" value={s.lga} />
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="lg" radius="lg">
          <h3 className={`${classes.sectionTitle} ${classes.sectionTitleRow}`}>
            <Users2 size={15} /> Guardian
          </h3>
          <SimpleGrid cols={2} spacing="sm">
            <Field label="Guardian name" value={s.guardian_name} />
            <Field label="Guardian phone" value={s.guardian_phone} mono />
            <div className={classes.span2}><Field label="Guardian email" value={s.guardian_email} /></div>
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="lg" radius="lg">
          <h3 className={`${classes.sectionTitle} ${classes.sectionTitleRow}`}>
            <HeartPulse size={15} /> Medical &amp; welfare
          </h3>
          <SimpleGrid cols={2} spacing="sm">
            <div><Field label="Blood group" value={s.blood_group} /></div>
            <div><Field label="Genotype" value={s.genotype} /></div>
            <div className={classes.span2}><Field label="Notes" value={s.health_notes} /></div>
          </SimpleGrid>
        </Paper>

        <div className={classes.academicCard}>
          <Paper withBorder p="lg" radius="lg">
            <h3 className={classes.sectionTitle}>Academic record</h3>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
              <div>
                <div className={classes.eyebrow}>Enrollment history</div>
                {s.enrollments.map((e) => (
                  <div key={e.session + e.class} className={classes.historyRow}>
                    <span className={classes.historyPrimary}>{e.class}</span>
                    <span className={classes.historySecondary}>{e.session}{e.is_current ? ' · current' : ''}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className={classes.eyebrow}>Published results</div>
                {s.published_results.length === 0 ? (
                  <Text size="sm" c="dimmed">No published terms yet.</Text>
                ) : s.published_results.map((p) => (
                  <div key={p.session + p.term} className={classes.resultRow}>
                    <span className={classes.historyPrimary}>{p.session} · Term {p.term}</span>
                    <span className={classes.resultMarks}>{p.total_mark != null ? `${p.total_mark} marks · ` : ''}{p.average != null ? `${p.average}%` : '—'}</span>
                    {p.verdict && (
                      <Badge color="green" variant="light" radius="xl" size="xs">
                        {VERDICTS[p.verdict]}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </SimpleGrid>
          </Paper>
        </div>
      </SimpleGrid>

      {/* ---- edit modal ---- */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit ${fullName}`} wide>
        <form onSubmit={saveEdit}>
          <Stack gap="md">
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
              {[['First name', 'first_name'], ['Middle name', 'middle_name'], ['Last name', 'last_name']].map(([l, k]) => (
                <TextInput
                  key={k}
                  label={l}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              ))}
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
              <TextInput
                type="date"
                label="Date of birth"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
              <Select
                label="Gender"
                value={form.gender}
                onChange={(value) => setForm({ ...form, gender: value || '' })}
                data={[
                  { value: '', label: 'Not set' },
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                ]}
                allowDeselect={false}
              />
              <TextInput
                label="House"
                value={form.house}
                onChange={(e) => setForm({ ...form, house: e.target.value })}
              />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                label="Student phone"
                value={form.student_phone}
                onChange={(e) => setForm({ ...form, student_phone: e.target.value })}
              />
              <TextInput
                label="Student email"
                value={form.student_email}
                onChange={(e) => setForm({ ...form, student_email: e.target.value })}
              />
            </SimpleGrid>
            <TextInput
              label="Home address"
              value={form.home_address}
              onChange={(e) => setForm({ ...form, home_address: e.target.value })}
            />
            <SimpleGrid cols={{ base: 1, sm: 4 }} spacing="sm">
              {[['State of origin', 'state_of_origin'], ['LGA', 'lga'], ['Blood group', 'blood_group'], ['Genotype', 'genotype']].map(([l, k]) => (
                <TextInput
                  key={k}
                  label={l}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              ))}
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                label="Previous school"
                value={form.previous_school}
                onChange={(e) => setForm({ ...form, previous_school: e.target.value })}
              />
              <TextInput
                label="Medical notes"
                value={form.health_notes}
                onChange={(e) => setForm({ ...form, health_notes: e.target.value })}
              />
              <Select
                label="Fee status"
                value={form.fee_status || ''}
                onChange={(value) => setForm({ ...form, fee_status: value || '' })}
                data={[
                  { value: '', label: 'Not set' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'part_paid', label: 'Part-paid' },
                  { value: 'owing', label: 'Owing' },
                ]}
                allowDeselect={false}
              />
              <Select
                label="Student status"
                value={form.status || 'active'}
                onChange={(value) => setForm({ ...form, status: value || 'active' })}
                data={[
                  { value: 'active', label: 'Active' },
                  { value: 'withdrawn', label: 'Withdrawn' },
                  { value: 'transferred', label: 'Transferred' },
                  { value: 'graduated', label: 'Graduated' },
                ]}
                allowDeselect={false}
              />
            </SimpleGrid>
            <div className={classes.guardianSection}>
              <div className={classes.fieldLabel}>Guardian</div>
              <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm" mt={6}>
                <TextInput
                  placeholder="Name"
                  value={form.guardian_name}
                  onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
                  aria-label="Guardian name"
                />
                <TextInput
                  placeholder="Phone"
                  value={form.guardian_phone}
                  onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })}
                  aria-label="Guardian phone"
                />
                <TextInput
                  placeholder="Email"
                  value={form.guardian_email}
                  onChange={(e) => setForm({ ...form, guardian_email: e.target.value })}
                  aria-label="Guardian email"
                />
              </SimpleGrid>
            </div>
            {err && (
              <Alert color="red" variant="light" radius="md" p="sm">{err}</Alert>
            )}
            <Button type="submit" icon={Pencil} loading={busy} disabled={busy}>Save profile</Button>
          </Stack>
        </form>
      </Modal>

      <Modal
        open={!!creds}
        onClose={() => setCreds(null)}
        title={creds?.kind === 'guardian' ? 'Guardian login created' : 'Student login created'}
      >
        {creds && (
          <Stack gap="md">
            <Alert color="green" variant="light" radius="md" p="sm">
              The password is shown <b>now only</b>. Give it to the
              {creds.kind === 'guardian' ? ' parent or guardian' : ' student'} and ask them to change it after signing in.
            </Alert>
            <div className={classes.credBox}>
              {creds.username} · {creds.password}
            </div>
            <Group gap="sm">
              <Button
                variant="ghost"
                icon={Copy}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`${creds.username} · ${creds.password}`);
                    setBanner({ kind: 'ok', text: 'Login copied to the clipboard.' });
                  } catch { /* clipboard blocked */ }
                }}
              >
                Copy login
              </Button>
              <Button onClick={() => setCreds(null)}>Done</Button>
            </Group>
            <Text size="xs" c="dimmed">
              {creds.kind === 'guardian'
                ? 'The guardian signs in on the ARPIS Secondary page with this username and password. If they have other children, the school can link them to the same login.'
                : 'The student signs in on the ARPIS Secondary page with their admission number and this password.'}
            </Text>
          </Stack>
        )}
      </Modal>
    </div>
  );
}
