import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ActionIcon, Alert, Badge, Group, Select, SimpleGrid, Stack, Table, Text, TextInput,
} from '@mantine/core';
import {
  IconUsers as Users, IconUserPlus as UserPlus, IconUpload as Upload, IconDownload as Download,
  IconSearch as Search, IconPencil as Pencil, IconArrowsLeftRight as ArrowLeftRight,
  IconTrash as Trash2, IconInfoCircle as Info, IconPlus as Plus, IconUserCog as UserCog,
} from '@tabler/icons-react';
import { useMediaQuery } from '@mantine/hooks';
import { PageHeader, Button, Modal, EmptyState, Spinner } from '../../components/ui';
import DataGrid from '../../components/DataGrid';
import { API, authFetch } from '../../lib/api';
import styles from './StudentsPage.module.css';

function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function useFetch() {
  const [loading, setLoading] = useState(true);
  const guard = useRef(0);
  const run = useCallback(async (fn) => {
    const ticket = ++guard.current;
    setLoading(true);
    try {
      return await fn();
    } finally {
      if (ticket === guard.current) setLoading(false);
    }
  }, []);
  return { loading, run };
}

const emptyForm = {
  first_name: '', middle_name: '', last_name: '', gender: '', date_of_birth: '',
  class_id: '', guardian_name: '', guardian_phone: '', guardian_email: '',
};

/**
 * Student Registry — records, admission numbers and class enrollments.
 * SchoolAdmin edits; Teachers and Exam Officers read.
 */
export default function StudentsPage({ myRole, openProfile }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [classes, setClasses] = useState([]);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const { loading, run } = useFetch();
  const [banner, setBanner] = useState(null); // {kind:'ok'|'err', text}
  const [loadingMore, setLoadingMore] = useState(false);

  // modals
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErr, setFormErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [portal, setPortal] = useState(null);      // student row in the portal modal
  const [portalCreds, setPortalCreds] = useState(null);
  const [bulkPortalOpen, setBulkPortalOpen] = useState(false);
  const [bulkClassId, setBulkClassId] = useState('');
  const [bulkCreds, setBulkCreds] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  // bump whenever the base list reloads so in-flight Load-more appends self-discard
  const loadSeq = useRef(0);
  const [loadMoreFail, setLoadMoreFail] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async (q = debounced, cls = classFilter) => {
    await run(async () => {
      const params = new URLSearchParams({ limit: '200' });
      if (q.trim()) params.set('query', q.trim());
      if (cls) params.set('class_id', cls);
      const [sr, cr] = await Promise.all([
        authFetch(`${API}/api/secondary/students?${params}`),
        authFetch(`${API}/api/secondary/classes`),
      ]);
      if (sr.ok) { const d = await sr.json(); setRows(d.students || []); setTotal(d.total || 0); }
      if (cr.ok) setClasses(await cr.json());
      setLoadMoreFail(false);
      loadSeq.current += 1;   // invalidates any in-flight Load-more append
    });
  }, [debounced, classFilter, run]);

  useEffect(() => { load(); }, [load]);

  // next page: offset = what is already shown, appended below the table
  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    // any newer search/filter reload bumps loadSeq; a stale append discards itself
    const seq = loadSeq.current;
    try {
      const params = new URLSearchParams({ limit: '200', offset: String(rows.length) });
      if (debounced.trim()) params.set('query', debounced.trim());
      if (classFilter) params.set('class_id', classFilter);
      const r = await authFetch(`${API}/api/secondary/students?${params}`);
      if (!r.ok) { setLoadMoreFail(true); return; }
      const d = await r.json();
      setLoadMoreFail(false);
      if (loadSeq.current === seq) {
        setRows((prev) => [...prev, ...(d.students || [])]);
        setTotal(d.total || 0);
      }
    } catch {
      setLoadMoreFail(true);
    } finally { setLoadingMore(false); }
  };

  const downloadTemplate = async () => {
    const r = await authFetch(`${API}/api/secondary/students/template.csv`);
    if (!r.ok) return;
    const text = await r.text();
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'students_import_template.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const exportStudents = async () => {
    try {
      const r = await authFetch(`${API}/api/secondary/exports/students.csv`);
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'The export could not be prepared.' });
        return;
      }
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url; a.download = 'students.csv'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setBanner({ kind: 'ok', text: 'Student registry exported — open students.csv in Excel.' });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    }
  };

  const openEdit = (row) => {
    setForm({
      first_name: row.first_name, middle_name: row.middle_name || '', last_name: row.last_name,
      gender: row.gender || '', date_of_birth: row.date_of_birth || '',
      class_id: row.class_id, guardian_name: row.guardian_name || '',
      guardian_phone: row.guardian_phone || '', guardian_email: row.guardian_email || '',
    });
    setFormErr('');
    setEditing(row);
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!form.guardian_phone.trim()) {
      setFormErr('A guardian phone number is required — SMS results and fee reminders depend on it.');
      return;
    }
    setBusy(true); setFormErr('');
    try {
      const payload = {
        first_name: form.first_name.trim(), middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(), gender: form.gender,
        date_of_birth: form.date_of_birth || null,
        guardian_name: form.guardian_name.trim(), guardian_phone: form.guardian_phone.trim(),
        guardian_email: form.guardian_email.trim(),
      };
      const r = editing
        ? await authFetch(`${API}/api/secondary/students/${editing.id}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        : await authFetch(`${API}/api/secondary/students`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, class_id: form.class_id }) });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setFormErr(data?.detail || 'The student could not be saved.'); return; }
      setAddOpen(false); setEditing(null);
      setBanner(editing
        ? { kind: 'ok', text: `${payload.first_name} ${payload.last_name} updated.` }
        : { kind: 'ok', text: `${payload.first_name} ${payload.last_name} admitted as ${data.admission_number}.` });
      load();
    } catch {
      setFormErr('Could not reach the server.');
    } finally { setBusy(false); }
  };

  const submitImport = async (e) => {
    e.preventDefault();
    const file = e.target.file.files[0];
    if (!file || busy) return;
    setBusy(true); setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await authFetch(`${API}/api/secondary/students/bulk-import`, { method: 'POST', body: fd });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setImportResult({ failed: 1, created: 0, errors: [{ row: 0, error: data?.detail || 'Import failed.' }] }); return; }
      setImportResult(data);
      load(query, classFilter);
    } catch {
      setImportResult({ failed: 1, created: 0, errors: [{ row: 0, error: 'Could not reach the server.' }] });
    } finally { setBusy(false); }
  };

  const submitMove = async (e) => {
    e.preventDefault();
    if (!moving || busy) return;
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/${moving.id}/move`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: moving.newClass }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: data?.detail || 'The move failed.' }); return; }
      setBanner({ kind: 'ok', text: `${moving.name} moved to ${classes.find((c) => c.id === moving.newClass)?.display_name || 'the new class'}.` });
      setMoving(null);
      load();
    } finally { setBusy(false); }
  };

  const portalAction = async (student, action) => {
    if (!student || busy) return;
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/${student.id}/portal`, {
        method: action === 'disable' ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: action === 'disable' ? undefined : JSON.stringify(action === 'reset' ? { reset: true } : {}),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'The portal action failed.' }); return; }
      if (action === 'disable') {
        setBanner({ kind: 'ok', text: `${student.name}'s portal account was disabled.` });
        setPortal(null);
      } else {
        setPortalCreds({ username: d.username, password: d.password });
      }
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const bulkPortal = async (e) => {
    e.preventDefault();
    if (!bulkClassId || bulkBusy) return;
    setBulkBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/students/portal/bulk`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_id: bulkClassId }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setBanner({ kind: 'err', text: d?.detail || 'The class logins could not be created.' });
        return;
      }
      setBulkCreds(d);
      setBanner({ kind: 'ok', text: `${d.created} portal login${d.created === 1 ? '' : 's'} generated.` });
      load();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally {
      setBulkBusy(false);
    }
  };

  const downloadBulkCreds = () => {
    if (!bulkCreds) return;
    const rows = [['Student', 'Admission No', 'Username', 'Password'],
      ...(bulkCreds.credentials || []).map((c) => [c.student, c.admission_number, c.username, c.password])];
    const text = '\ufeff' + rows
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'student-portal-logins.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const removeStudent = async (row) => {
    if (!window.confirm(`Delete ${row.name} (${row.admission_number})? Students with scores cannot be deleted.`)) return;
    const r = await authFetch(`${API}/api/secondary/students/${row.id}`, { method: 'DELETE' });
    const data = await r.json().catch(() => null);
    if (!r.ok) setBanner({ kind: 'err', text: data?.detail || 'Delete failed.' });
    else setBanner({ kind: 'ok', text: `${row.name} removed.` });
    load();
  };

  const compact = useMediaQuery('(max-width: 640px)');

  const columnDefs = [
    {
      field: 'admission_number',
      headerName: 'Admission №',
      minWidth: 150,
      cellRenderer: (p) => <Text className={styles.admission}>{p.value}</Text>,
    },
    {
      field: 'name',
      headerName: 'Name',
      flex: 1.4,
      minWidth: 170,
      cellRenderer: (p) => (
        <div className={styles.nameCell}>
          <button
            type="button"
            onClick={() => openProfile?.(p.data.id)}
            title="Open profile"
            className={styles.nameLink}
          >
            {p.data.name}
          </button>
          {p.data.status !== 'active' && (
            <Badge size="xs" variant="default" radius="sm" className={styles.statusTag}>{p.data.status}</Badge>
          )}
          {compact && <span className={styles.mobileAdmission}>{p.data.admission_number}</span>}
        </div>
      ),
    },
    { field: 'class', headerName: 'Class arm', minWidth: 115 },
    {
      field: 'gender',
      headerName: 'Gender',
      minWidth: 85,
      cellRenderer: (p) => (
        <span className={styles.capitalize}>
          {p.value ? p.value[0].toUpperCase() + p.value.slice(1) : '—'}
        </span>
      ),
    },
    {
      field: 'date_of_birth',
      headerName: 'Born',
      minWidth: 110,
      cellRenderer: (p) => <span className={styles.tabular}>{fmtDate(p.value)}</span>,
    },
    {
      field: 'guardian_name',
      headerName: 'Guardian',
      flex: 1.1,
      minWidth: 140,
      cellRenderer: (p) => (
        <div className={styles.guardianCell}>
          <div className={styles.guardianName}>{p.value || '—'}</div>
          {p.data.guardian_phone && <div className={styles.guardianPhone}>{p.data.guardian_phone}</div>}
        </div>
      ),
    },
    ...(isAdmin ? [{
      headerName: 'Actions',
      colId: 'actions',
      pinned: 'right',
      headerClass: 'jp-actions-header',
      flex: 0,
      width: compact ? 150 : 165,
      minWidth: compact ? 150 : 165,
      sortable: false,
      resizable: false,
      cellRenderer: (p) => (
        <Group gap={4} wrap="nowrap" justify="flex-end">
          <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`Edit ${p.data.name}`}
            title="Edit details" onClick={() => openEdit(p.data)}>
            <Pencil size={15} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`Move ${p.data.name} to another class arm`}
            title="Move class arm" onClick={() => setMoving({ ...p.data, newClass: p.data.class_id })}>
            <ArrowLeftRight size={15} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`Student portal login for ${p.data.name}`}
            title="Student portal login" onClick={() => { setPortal(p.data); setPortalCreds(null); }}>
            <UserCog size={15} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`Delete ${p.data.name}`}
            title="Delete" className={styles.dangerIcon} onClick={() => removeStudent(p.data)}>
            <Trash2 size={15} />
          </ActionIcon>
        </Group>
      ),
    }] : []),
  ].filter((c) => !compact || ['name', 'actions'].includes(c.field || c.colId));

  return (
    <div>
      <PageHeader
        eyebrow="Records · Registry"
        title="Student Registry"
        subtitle={`Every ${total ? `one of your ${total} enrolled ${total === 1 ? 'student' : 'students'}` : 'enrolled student'}, with admission numbers and class arms.`}
        actions={isAdmin && (
          <>
            <Button variant="ghost" icon={Download} onClick={downloadTemplate}>Import template</Button>
            <Button variant="ghost" icon={Upload} onClick={() => { setImportResult(null); setImportOpen(true); }}>Import CSV</Button>
            <Button variant="ghost" icon={Download} onClick={exportStudents}>Export CSV</Button>
            <Button variant="ghost" icon={UserCog} onClick={() => {
              setBulkCreds(null);
              setBulkClassId(classFilter || classes[0]?.id || '');
              setBulkPortalOpen(true);
            }}>
              Portal logins
            </Button>
            <Button icon={UserPlus} onClick={() => { setForm({ ...emptyForm, class_id: classes[0]?.id || '' }); setFormErr(''); setAddOpen(true); }}>Add student</Button>
          </>
        )}
      />

      {banner && (
        <Alert
          mb="md"
          radius="md"
          variant="light"
          color={banner.kind === 'ok' ? 'green' : 'red'}
          icon={<Info size={14} />}
          withCloseButton={false}
          className={styles.banner}
        >
          <Group gap={8} wrap="nowrap" align="flex-start">
            <span className={styles.bannerText}>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className={styles.dismissBtn}>dismiss</button>
          </Group>
        </Alert>
      )}

      {/* filters */}
      <div className={styles.filters}>
        <TextInput
          className={styles.search}
          placeholder="Search by admission number or name…"
          leftSection={<Search size={15} />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search students"
        />
        <Select
          className={styles.classFilter}
          value={classFilter}
          onChange={(value) => setClassFilter(value || '')}
          data={[
            { value: '', label: 'All class arms' },
            ...classes.map((c) => ({ value: String(c.id), label: `${c.display_name} · ${c.students} students` })),
          ]}
          allowDeselect={false}
          aria-label="Filter by class arm"
        />
      </div>

      {loading ? <Spinner label="Loading students…" /> : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={debounced || classFilter ? 'No students match' : 'No students yet'}
          hint={isAdmin
            ? 'Add students one by one, or import the whole class from a CSV file.'
            : 'Ask your school administrator to enrol students.'}
          action={isAdmin && !debounced && !classFilter && (
            <span className={styles.emptyActions}>
              <Button icon={UserPlus} onClick={() => { setForm({ ...emptyForm, class_id: classes[0]?.id || '' }); setAddOpen(true); }}>Add student</Button>
              <Button variant="ghost" icon={Upload} onClick={() => setImportOpen(true)}>Import CSV</Button>
            </span>
          )}
        />
      ) : (
        <div className={styles.sheet}>
          <DataGrid
            rowData={rows}
            height={560}
            emptyTitle="No students to show"
            emptyHint="Enrol a student to get started."
            columnDefs={columnDefs}
            getRowId={(p) => String(p.data.id)}
          />
          <div className={styles.footer}>
            Showing {rows.length} of {total} enrolled students
          </div>
          {rows.length < total && (
            <div className={styles.loadMoreBar}>
              {loadMoreFail && (
                <span className={styles.loadMoreError}>Could not load the next page — try again.</span>
              )}
              <Button variant="ghost" icon={Plus} onClick={loadMore} disabled={loadingMore} loading={loadingMore}>
                Load more
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ---------- add / edit modal ---------- */}
      <Modal open={addOpen || !!editing} onClose={() => { setAddOpen(false); setEditing(null); }}
        title={editing ? `Edit ${editing.name}` : 'Add student'}>
        <form onSubmit={submitForm}>
          <Stack gap="md">
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                autoFocus
                label="First name *"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
              <TextInput
                label="Middle name"
                value={form.middle_name}
                onChange={(e) => setForm({ ...form, middle_name: e.target.value })}
              />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                label="Last name *"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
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
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                type="date"
                label="Date of birth"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
              {!editing && (
                <Select
                  label="Joins class arm *"
                  value={form.class_id === '' || form.class_id == null ? '' : String(form.class_id)}
                  onChange={(value) => setForm({ ...form, class_id: value })}
                  data={[
                    { value: '', label: 'Choose…' },
                    ...classes.map((c) => ({ value: String(c.id), label: c.display_name })),
                  ]}
                  allowDeselect={false}
                />
              )}
            </SimpleGrid>
            <div className={styles.guardianSection}>
              <Text className={styles.sectionEyebrow}>Guardian</Text>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <TextInput
                  placeholder="Guardian name"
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
              </SimpleGrid>
              <TextInput
                mt="sm"
                placeholder="Guardian email (optional)"
                value={form.guardian_email}
                onChange={(e) => setForm({ ...form, guardian_email: e.target.value })}
                aria-label="Guardian email (optional)"
              />
            </div>
            {!editing && (
              <Text className={styles.modalHint}>
                The admission number is generated automatically — leave it to the system, or
                import a CSV when the school already numbers its students.
              </Text>
            )}
            {formErr && (
              <Alert color="red" variant="light" radius="md" p="sm">
                {formErr}
              </Alert>
            )}
            <Button type="submit" icon={Plus} loading={busy}
              disabled={busy || !form.first_name.trim() || !form.last_name.trim() || (!editing && !form.class_id)}>
              {editing ? 'Save changes' : 'Admit student'}
            </Button>
          </Stack>
        </form>
      </Modal>

      {/* ---------- student portal modal ---------- */}
      <Modal open={!!portal} onClose={() => { setPortal(null); setPortalCreds(null); }}
        title={`Student portal — ${portal?.name || ''}`}>
        {portalCreds ? (
          <Stack gap="md">
            <Alert color="green" variant="light" radius="md" p="sm">
              Portal login created. The password is shown <b>now only</b> — store it before closing:
            </Alert>
            <div className={styles.credBox}>
              {portalCreds.username} · {portalCreds.password}
            </div>
            <Text size="xs" c="dimmed">The student signs in on the ARPIS Secondary page with their admission number and this password.</Text>
            <Button variant="ghost" onClick={() => { setPortal(null); setPortalCreds(null); }}>Done</Button>
          </Stack>
        ) : (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              {portal?.portal
                ? 'This student already has a portal login. Reset the password or disable self-service.'
                : 'Give this student a self-service login (username = admission number) so they can view their published results.'}
            </Text>
            <Group gap="sm">
              <Button icon={UserCog} onClick={() => portalAction(portal, portal?.portal ? 'reset' : 'enable')} disabled={busy} loading={busy}>
                {portal?.portal ? 'New password' : 'Enable portal'}
              </Button>
              {portal?.portal && (
                <Button variant="ghost" onClick={() => portalAction(portal, 'disable')} disabled={busy}>Disable login</Button>
              )}
            </Group>
          </Stack>
        )}
      </Modal>

      {/* ---------- move modal ---------- */}
      <Modal open={!!moving} onClose={() => setMoving(null)} title={`Move ${moving?.name || ''}`}>
        <form onSubmit={submitMove}>
          <Stack gap="md">
            <Text size="sm" c="dimmed">Choose the class arm {moving?.name} joins in the current session.</Text>
            <Select
              value={moving?.newClass != null && moving?.newClass !== '' ? String(moving.newClass) : null}
              onChange={(value) => setMoving({ ...moving, newClass: value || '' })}
              data={classes.map((c) => ({ value: String(c.id), label: c.display_name }))}
              aria-label="New class arm"
            />
            <Group gap="sm" justify="flex-end">
              <Button type="button" variant="ghost" onClick={() => setMoving(null)}>Cancel</Button>
              <Button type="submit" icon={ArrowLeftRight} disabled={busy || moving?.newClass === moving?.class_id} loading={busy}>
                Move student
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* ---------- bulk portal logins ---------- */}
      <Modal
        open={bulkPortalOpen}
        onClose={() => { setBulkPortalOpen(false); setBulkCreds(null); }}
        title="Portal logins for a class"
        wide
      >
        {bulkCreds ? (
          <Stack gap="md">
            <Alert color={bulkCreds.failed?.length ? 'yellow' : 'green'} variant="light" radius="md" p="sm">
              {bulkCreds.created} login{bulkCreds.created === 1 ? '' : 's'} generated.
              The passwords are shown <b>now only</b> — download the sheet before closing.
            </Alert>
            {bulkCreds.failed?.length > 0 && (
              <Alert color="red" variant="light" radius="md" p="sm">
                {bulkCreds.failed.map((f) => `${f.student} (${f.admission_number}): ${f.reason}`).join(' · ')}
              </Alert>
            )}
            <div className={styles.bulkList}>
              <Table verticalSpacing="xs" horizontalSpacing="sm">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Student</Table.Th>
                    <Table.Th>Admission №</Table.Th>
                    <Table.Th>Password</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {(bulkCreds.credentials || []).map((c) => (
                    <Table.Tr key={c.admission_number}>
                      <Table.Td>{c.student}</Table.Td>
                      <Table.Td className={styles.admission}>{c.admission_number}</Table.Td>
                      <Table.Td><code>{c.password}</code></Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </div>
            <Group justify="flex-end" gap="sm">
              <Button variant="ghost" icon={Download} onClick={downloadBulkCreds}>Download CSV</Button>
              <Button onClick={() => { setBulkPortalOpen(false); setBulkCreds(null); }}>Done</Button>
            </Group>
          </Stack>
        ) : (
          <form onSubmit={bulkPortal}>
            <Stack gap="md">
              <Text size="sm" c="dimmed">
                This creates (or resets) a student login for every current student in the chosen
                class arm. Usernames are the admission numbers; passwords are generated once.
              </Text>
              <Select
                label="Class arm"
                data={classes.map((c) => ({ value: String(c.id), label: `${c.display_name} · ${c.students} students` }))}
                value={bulkClassId}
                onChange={(value) => setBulkClassId(value || '')}
                allowDeselect={false}
              />
              <Alert color="yellow" variant="light" radius="md" p="sm">
                Existing student passwords in this class will be replaced. Print or download the
                credential sheet before you close the next screen.
              </Alert>
              <Group justify="flex-end" gap="sm">
                <Button type="button" variant="ghost" onClick={() => setBulkPortalOpen(false)}>Cancel</Button>
                <Button type="submit" icon={UserCog} loading={bulkBusy} disabled={!bulkClassId || bulkBusy}>
                  Generate logins
                </Button>
              </Group>
            </Stack>
          </form>
        )}
      </Modal>

      {/* ---------- CSV import modal ---------- */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import students (CSV)" wide>
        <form onSubmit={submitImport}>
          <Stack gap="md">
            <div className={styles.importNote}>
              <Info size={15} className={styles.importNoteIcon} />
              <span>
                Download the <b>Import template</b> first — it names this
                school's real class arms. Columns: admission number (leave blank to auto-number),
                names, gender, date of birth (2011-06-14 or 14/06/2011), class, guardian details.
                Valid rows are created; bad rows are reported individually.
              </span>
            </div>
            <input name="file" type="file" accept=".csv,text/csv" required className={styles.fileInput} />
            <Group gap="md">
              <Button type="submit" icon={Upload} loading={busy} disabled={busy}>Import file</Button>
              <button type="button" onClick={downloadTemplate} className={styles.textLink}>Download template</button>
            </Group>
            <AnimatePresence>
              {importResult && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={styles.importResult}
                >
                  <Alert
                    color={importResult.failed === 0 ? 'green' : 'yellow'}
                    variant="light"
                    radius="md"
                    p="sm"
                  >
                    {importResult.created} students created{importResult.failed ? `, ${importResult.failed} rows need attention` : '.'}
                    {importResult.session && <> — enrolled into <b>{importResult.session}</b></>}
                  </Alert>
                  {importResult.errors?.length > 0 && (
                    <div className={styles.importErrors}>
                      <Table verticalSpacing="xs" horizontalSpacing="sm">
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th>CSV row</Table.Th>
                            <Table.Th>Problem</Table.Th>
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {importResult.errors.map((e, i) => (
                            <Table.Tr key={i}>
                              <Table.Td className={styles.importRow}>{e.row || '—'}</Table.Td>
                              <Table.Td>{e.error}</Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </Stack>
        </form>
      </Modal>
    </div>
  );
}
