import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Badge, Group, Paper, Select, SimpleGrid, Stack, Table, Text, Textarea, TextInput,
} from '@mantine/core';
import {
  IconUsersGroup as Users2, IconPencil as Pencil, IconUpload as Upload, IconShieldCheck as ShieldCheck,
  IconAward as Award, IconUser as User, IconTrash as Trash2, IconUserPlus as UserPlus,
  IconArrowRight as ArrowRight,
} from '@tabler/icons-react';
import { PageHeader, Button, Modal, Spinner, EmptyState } from '../../components/ui';
import DataGrid from '../../components/DataGrid';
import { API, authFetch } from '../../lib/api';
import classes from './StaffPage.module.css';

const ROLE_LABELS = { SchoolAdmin: 'School Administrator', ExamOfficer: 'Exam Officer', Teacher: 'Teacher' };
const ROLE_COLORS = {
  SchoolAdmin: 'ink',
  ExamOfficer: 'seal',
  Teacher: 'blue',
};
const STATUS_LABELS = {
  not_started: ['No marks yet', 'neutral'],
  draft: ['Draft', 'neutral'],
  submitted: ['Awaiting review', 'warning'],
  under_review: ['Under review', 'warning'],
  approved: ['Approved', 'success'],
  returned: ['Returned', 'danger'],
  published: ['Published', 'success'],
};
const STATUS_COLORS = {
  neutral: 'gray',
  warning: 'yellow',
  success: 'green',
  danger: 'red',
};

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('');
}

function Photo({ userId, hasPhoto, name, size = 44, tick = 0 }) {
  const [failed, setFailed] = useState(!hasPhoto);
  const [url, setUrl] = useState(null);
  useEffect(() => {
    setFailed(!hasPhoto);
    if (!hasPhoto) { setUrl(null); return; }
    let alive = true;
    authFetch(`${API}/api/secondary/staff/${userId}/photo?v=${tick}`, { cache: 'reload' })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (alive && b) setUrl(URL.createObjectURL(b)); else if (alive) setFailed(true); })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [userId, hasPhoto, tick]);
  return (
    <div className={classes.photo} style={{ width: size, height: size }}>
      {!failed && url ? (
        <img src={url} alt={name} className={classes.photoImg} onError={() => setFailed(true)} />
      ) : (
        <span className={classes.photoInitials} style={{ fontSize: size * 0.32 }}>{initials(name)}</span>
      )}
    </div>
  );
}

/**
 * Staff & Teachers — the school's staff records: who teaches and marks what,
 * form classes, and the reporting line. A school-portal directory page.
 */
export default function StaffPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [people, setPeople] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [banner, setBanner] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ role: 'Teacher', first_name: '', last_name: '',
    username: '', email: '', title: '', qualification: '' });
  const [addCreds, setAddCreds] = useState(null);
  const [addBusy, setAddBusy] = useState(false);
  const [photoTick, setPhotoTick] = useState(0);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await authFetch(`${API}/api/secondary/staff`);
      if (r.ok) setPeople(await r.json());
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitAddStaff = async (e) => {
    e.preventDefault();
    if (addBusy) return;
    setAddBusy(true); setErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/staff`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Could not create the account.' }); return; }
      setAddCreds({ username: d.username, password: d.password, role: d.role });
      setAddOpen(false);
      setBanner({ kind: 'ok', text: 'Staff account created - the password shows once.' });
      load();
    } finally { setAddBusy(false); }
  };

  const openProfile = async (user) => {
    setSelected(null);
    const r = await authFetch(`${API}/api/secondary/staff/${user.user_id}`);
    if (r.ok) setSelected(await r.json());
  };

  const openEdit = () => {
    setForm({
      title: selected.title || '', qualification: selected.qualification || '',
      phone: selected.phone || '', staff_since: selected.staff_since || '',
      notes: selected.notes || '', reports_to: selected.reports_to?.user_id || '',
    });
    setErr('');
    setEditOpen(true);
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const r = await authFetch(`${API}/api/secondary/staff/${selected.user_id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, reports_to: form.reports_to || null }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setErr(d?.detail || 'Saving failed.'); return; }
      setEditOpen(false);
      await openProfile(selected);
      load();
    } finally { setBusy(false); }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    const fd = new FormData();
    fd.append('file', file);
    await authFetch(`${API}/api/secondary/staff/${selected.user_id}/photo`, { method: 'PUT', body: fd });
    setPhotoTick((t) => t + 1);
    await openProfile(selected);
    setBanner({ kind: 'ok', text: 'Profile photo updated.' });
    load();
  };

  const removePhoto = async () => {
    await authFetch(`${API}/api/secondary/staff/${selected.user_id}/photo`, { method: 'DELETE' });
    setPhotoTick((t) => t + 1);
    await openProfile(selected);
    load();
  };

  const columnDefs = [
    {
      field: 'name',
      headerName: 'Staff',
      flex: 1.7,
      minWidth: 240,
      cellRenderer: (p) => (
        <Group gap={10} wrap="nowrap" className={classes.staffCell}>
          <Photo userId={p.data.user_id} hasPhoto={p.data.has_photo} name={p.data.name} size={34} tick={photoTick} />
          <div className={classes.staffText}>
            <button
              type="button"
              className={classes.staffName}
              title="Open staff record"
              onClick={(e) => { e.stopPropagation(); openProfile(p.data); }}
            >
              {p.data.title ? `${p.data.title} ` : ''}{p.data.name}
            </button>
            {!p.data.is_active && (
              <Badge size="xs" variant="default" radius="sm" className={classes.inactiveBadge}>inactive</Badge>
            )}
          </div>
        </Group>
      ),
    },
    {
      field: 'role',
      headerName: 'Role',
      width: 200,
      minWidth: 200,
      cellRenderer: (p) => (
        <Badge color={ROLE_COLORS[p.data.role] || 'gray'} variant="filled" size="sm" radius="xl" className={classes.roleBadge}>
          {ROLE_LABELS[p.data.role] || p.data.role}
        </Badge>
      ),
    },
    {
      field: 'username',
      headerName: 'Username',
      minWidth: 160,
      cellRenderer: (p) => <Text className={classes.username}>{p.value}</Text>,
    },
    {
      field: 'assignments',
      headerName: 'Subjects',
      minWidth: 140,
      cellRenderer: (p) => (
        <span className={classes.meta}>
          <b>{p.data.assignments}</b> subject{p.data.assignments === 1 ? '' : 's'} marking
        </span>
      ),
    },
    {
      field: 'form_classes',
      headerName: 'Form classes',
      minWidth: 130,
      cellRenderer: (p) => (
        <span className={classes.meta}>
          <b>{p.data.form_classes}</b> form class{p.data.form_classes === 1 ? '' : 'es'}
        </span>
      ),
    },
    {
      headerName: 'Reports to',
      colId: 'reports_to',
      flex: 1.2,
      minWidth: 190,
      cellRenderer: (p) => (
        <span className={classes.reportsTo}>
          <ShieldCheck size={12} />
          {p.data.reports_to ? <>reports to <b>{p.data.reports_to.name}</b></> : <>top of the reporting line</>}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Administration · Staff"
        title="Staff & Teachers"
        subtitle="Who teaches and marks what, form classes, and the reporting line — the school's staff records."
      />

      {isAdmin && (
        <div className={classes.addRow}>
          <Button icon={UserPlus} onClick={() => { setAddForm({ role: 'Teacher', first_name: '', last_name: '', username: '', email: '', title: '', qualification: '' }); setAddCreds(null); setAddOpen(true); }}>
            Add staff member
          </Button>
        </div>
      )}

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

      {loading ? <Spinner label="Loading staff records…" /> : people.length === 0 ? (
        <EmptyState icon={Users2} title="No staff accounts yet"
          hint="Staff accounts are issued by the school administrator." />
      ) : (
        <div className={classes.sheet}>
          <DataGrid
            rowData={people}
            height={560}
            emptyTitle="No staff accounts yet"
            emptyHint="Staff accounts are issued by the school administrator."
            columnDefs={columnDefs}
            getRowId={(p) => String(p.data.user_id)}
            onRowClicked={(e) => openProfile(e.data)}
          />
        </div>
      )}

      {/* ---- profile panel ---- */}
      <Modal open={!!selected} onClose={() => setSelected(null)} wide
        title={selected ? `${selected.title ? selected.title + ' ' : ''}${selected.name}` : ''}>
        {selected && (
          <Stack gap="lg">
            <div className={classes.profileHead}>
              <div className={classes.photoWrap}>
                <Photo userId={selected.user_id} hasPhoto={selected.has_photo} name={selected.name} size={76} tick={photoTick} />
                {isAdmin && (
                  <>
                    <label className={classes.photoUpload} title="Upload photo">
                      <Upload size={13} />
                      <input type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" hidden onChange={uploadPhoto} />
                    </label>
                    {selected.has_photo && (
                      <button type="button" onClick={removePhoto} title="Remove photo"
                        aria-label="Remove photo" className={classes.photoRemove}>
                        <Trash2 size={13} />
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className={classes.profileIdentity}>
                <Badge color={ROLE_COLORS[selected.role] || 'gray'} variant="filled" size="sm" radius="xl" className={classes.roleBadge}>
                  {ROLE_LABELS[selected.role]}
                </Badge>
                <div className={classes.profileUsername}>{selected.username}</div>
                {selected.email && <div className={classes.profileEmail}>{selected.email}</div>}
              </div>
              {isAdmin && (
                <Button className={classes.editButton} icon={Pencil} onClick={openEdit}>Edit record</Button>
              )}
            </div>

            {/* identity & qualification */}
            <Paper withBorder p="md" radius="md" bg="var(--jp-surface-2)">
              <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
                {[[selected.title || '—', 'Title'], [selected.qualification || '—', 'Qualification'],
                  [selected.staff_since || '—', 'Staff since'], [selected.phone || '—', 'Phone']].map(([v, l]) => (
                  <div key={l}>
                    <div className={classes.fieldLabel}>{l}</div>
                    <div className={classes.fieldValue}>{v}</div>
                  </div>
                ))}
              </SimpleGrid>
            </Paper>

            {/* reporting line */}
            <Paper withBorder p="md" radius="md" bg="var(--jp-surface-2)">
              <div className={classes.eyebrow}>Reporting line</div>
              <div className={classes.reportingLine}>
                <Badge color={ROLE_COLORS[selected.role] || 'gray'} variant="filled" size="lg" radius="sm"
                  leftSection={<User size={13} />} className={classes.chainBadge}>
                  {selected.title ? selected.title + ' ' : ''}{selected.name}
                </Badge>
                {(selected.reports_chain || []).map((hop) => (
                  <span key={hop.user_id} className={classes.hop}>
                    <ArrowRight size={14} className={classes.hopArrow} />
                    <span className={classes.hopChip}>
                      {hop.name}
                      <span className={classes.hopRole}>{ROLE_LABELS[hop.role]}</span>
                    </span>
                  </span>
                ))}
              </div>
              {!selected.reports_to && (
                <Text size="xs" c="dimmed" mt={8}>No reporting head set — this staff member answers to the school head directly.</Text>
              )}
            </Paper>

            {/* subjects taught & marked */}
            <div>
              <div className={classes.eyebrowBlock}>
                Subjects teaching &amp; marking ({selected.assignments.length})
              </div>
              {selected.assignments.length === 0 ? (
                <Text size="sm" c="dimmed">No class subjects assigned yet. Assign them from Classes &amp; Subjects → open the class arm.</Text>
              ) : (
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                  {selected.assignments.map((a) => {
                    const batches = (selected.marking || []).filter((m) => m.class === a.class && m.subject === a.subject);
                    const live = batches[0];
                    const st = STATUS_LABELS[live?.status || 'not_started'] || ['—', 'neutral'];
                    return (
                      <Paper key={a.class_subject_id} withBorder p="sm" radius="md" className={classes.subjectCard}>
                        <div className={classes.subjectMain}>
                          <div className={classes.subjectName}>{a.subject}</div>
                          <div className={classes.subjectMeta}>{a.class} · {a.students} students</div>
                        </div>
                        <Badge color={STATUS_COLORS[st[1]] || 'gray'} variant="light" size="xs" radius="xl" className={classes.statusBadge}>
                          {st[0]}
                        </Badge>
                      </Paper>
                    );
                  })}
                </SimpleGrid>
              )}
            </div>

            {/* form classes */}
            {selected.form_classes.length > 0 && (
              <div>
                <div className={classes.eyebrowBlock}>Form classes</div>
                <div className={classes.formClassChips}>
                  {selected.form_classes.map((f) => (
                    <span key={f.id} className={classes.formClassChip}>
                      <Award size={13} className={classes.chipIcon} /> {f.class} · {f.students} students
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* marking history */}
            {(selected.marking || []).length > 0 && (
              <div>
                <div className={classes.eyebrowBlock}>Marking history</div>
                <div className={classes.historySheet}>
                  <Table.ScrollContainer minWidth={560}>
                    <Table verticalSpacing="xs" horizontalSpacing="sm">
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Session · Term</Table.Th>
                          <Table.Th>Subject</Table.Th>
                          <Table.Th>Class</Table.Th>
                          <Table.Th>Status</Table.Th>
                          <Table.Th>Marks</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {selected.marking.slice(0, 8).map((m, i) => (
                          <Table.Tr key={i}>
                            <Table.Td className={classes.historySession}>{m.session || '—'} · T{m.term ?? '—'}</Table.Td>
                            <Table.Td>{m.subject}</Table.Td>
                            <Table.Td>{m.class}</Table.Td>
                            <Table.Td className={classes.historyStatus}>{(STATUS_LABELS[m.status] || [m.status])[0]}</Table.Td>
                            <Table.Td className={classes.historyMarks}>{m.marks}</Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </Table.ScrollContainer>
                </div>
              </div>
            )}
          </Stack>
        )}
      </Modal>

      {/* ---- edit modal ---- */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit — ${selected?.name || ''}`}>
        <form onSubmit={saveEdit}>
          <Stack gap="md">
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                label="Title (Mr., Mrs., Dr.)"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <TextInput
                label="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                label="Qualification"
                placeholder="B.Ed, PGDE, NCE…"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
              />
              <TextInput
                type="date"
                label="Staff since"
                value={form.staff_since}
                onChange={(e) => setForm({ ...form, staff_since: e.target.value })}
              />
            </SimpleGrid>
            <Select
              label="Reports to"
              value={form.reports_to === '' || form.reports_to == null ? '' : String(form.reports_to)}
              onChange={(value) => setForm({ ...form, reports_to: value || '' })}
              data={[
                { value: '', label: 'Nobody (top of the line)' },
                ...(selected?.user_id ? people.filter((p) => p.user_id !== selected.user_id) : people).map((p) => ({
                  value: String(p.user_id),
                  label: `${p.title ? p.title + ' ' : ''}${p.name} (${ROLE_LABELS[p.role]})`,
                })),
              ]}
              allowDeselect={false}
            />
            <Textarea
              label="Notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
            {err && (
              <Alert color="red" variant="light" radius="md" p="sm">{err}</Alert>
            )}
            <Button type="submit" icon={Pencil} loading={busy} disabled={busy}>Save record</Button>
          </Stack>
        </form>
      </Modal>

      {/* ---------- add staff modal ---------- */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add staff member">
        {addCreds ? (
          <Stack gap="md">
            <Alert color="green" variant="light" radius="md" p="sm">
              Account created - the password is shown <b>now only</b>:
            </Alert>
            <div className={classes.credBox}>
              {addCreds.username} · {addCreds.password}
            </div>
            <Text size="xs" c="dimmed">They sign in on the ARPIS Secondary page with this username and password, then change their details from the profile.</Text>
            <Button variant="ghost" onClick={() => { setAddOpen(false); setAddCreds(null); }}>Done</Button>
          </Stack>
        ) : (
          <form onSubmit={submitAddStaff}>
            <Stack gap="md">
              <Select
                label="Role"
                value={addForm.role}
                onChange={(value) => setAddForm({ ...addForm, role: value })}
                data={[
                  { value: 'Teacher', label: 'Teacher' },
                  { value: 'ExamOfficer', label: 'Exam Officer' },
                ]}
                allowDeselect={false}
              />
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <TextInput
                  label="First name *"
                  value={addForm.first_name}
                  onChange={(e) => setAddForm({ ...addForm, first_name: e.target.value })}
                />
                <TextInput
                  label="Last name *"
                  value={addForm.last_name}
                  onChange={(e) => setAddForm({ ...addForm, last_name: e.target.value })}
                />
              </SimpleGrid>
              <TextInput
                label="Username *"
                placeholder="e.g. mr_okafor"
                leftSection={<User size={15} />}
                value={addForm.username}
                onChange={(e) => setAddForm({ ...addForm, username: e.target.value.toLowerCase() })}
              />
              <TextInput
                label="Email (optional)"
                autoComplete="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              />
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <TextInput
                  label="Title"
                  placeholder="Mr., Mrs., Dr."
                  value={addForm.title}
                  onChange={(e) => setAddForm({ ...addForm, title: e.target.value })}
                />
                <TextInput
                  label="Qualification"
                  placeholder="B.Ed, NCE, PGDE"
                  value={addForm.qualification}
                  onChange={(e) => setAddForm({ ...addForm, qualification: e.target.value })}
                />
              </SimpleGrid>
              {err && (
                <Alert color="red" variant="light" radius="md" p="sm">{err}</Alert>
              )}
              <Button type="submit" icon={UserPlus} loading={addBusy}
                disabled={addBusy || !addForm.first_name.trim() || !addForm.last_name.trim() || !addForm.username.trim()}>
                Create account
              </Button>
            </Stack>
          </form>
        )}
      </Modal>
    </div>
  );
}
