import { useState, useEffect } from 'react';
import {
  ActionIcon, Alert, Group, Paper, SimpleGrid, Stack, Table, Text, TextInput,
} from '@mantine/core';
import {
  IconBuilding as Building2, IconPencil as Pencil, IconTrash as Trash2,
  IconSearch, IconAlertTriangle,
} from '@tabler/icons-react';
import { PageHeader, Modal, Button, EmptyState, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import classes from './DepartmentManager.module.css';

const emptyDept = { name: '', practical_grouping: '', teaching_1: '', teaching_2: '' };

export default function DepartmentManager() {
  const [departments, setDepartments] = useState([]);
  const [query, setQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deptData, setDeptData] = useState(emptyDept);
  const [editing, setEditing] = useState(null); // department row being edited
  const [busy, setBusy] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null); // department row pending deletion
  const [deleting, setDeleting] = useState(null); // id of the row being deleted
  const [delError, setDelError] = useState(null);
  const [note, setNote] = useState(null);

  const fetchDepartments = async () => {
    try {
      const response = await authFetch(`${API}/api/departments`);
      const data = await response.json();
      setDepartments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching departments:', error);
      setDepartments([]);
    }
  };

  useEffect(() => { fetchDepartments(); }, []);

  const filtered = departments.filter(d =>
    !query || d.name.toLowerCase().includes(query.toLowerCase()));

  // Backend errors arrive as a JSON detail or a plain-text body — take either
  const readError = async (r, fallback) => {
    try {
      const d = await r.json();
      if (d?.detail || d?.message) return d.detail || d.message;
    } catch { /* not JSON */ }
    try {
      const t = await r.text();
      if (t) return t.trim().slice(0, 200);
    } catch { /* unreadable */ }
    return fallback;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy('save');
    try {
      const response = await authFetch(`${API}/api/departments/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deptData),
      });
      if (response.ok) {
        setIsModalOpen(false);
        setNote({ ok: true, text: editing ? `${deptData.name} updated.` : `${deptData.name} added to the catalogue.` });
        setEditing(null);
        setDeptData(emptyDept);
        fetchDepartments();
      } else {
        setNote({ ok: false, text: await readError(response, 'Error saving department.') });
      }
    } catch (error) {
      console.error('Error saving department:', error);
      setNote({ ok: false, text: 'Network error occurred.' });
    } finally {
      setBusy(null);
    }
  };

  // The save endpoint upserts by name: same name updates, a new name inserts.
  // GET returns the stored grouping values when the tenant's columns exist —
  // null (or a bare {id, name} row) on old databases, so prefill tolerates null.
  const openEdit = (d) => {
    setEditing(d);
    setDeptData({
      name: d.name,
      practical_grouping: d.practical_grouping ?? '',
      teaching_1: d.teaching_1 ?? '',
      teaching_2: d.teaching_2 ?? '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditing(null);
    setDeptData(emptyDept);
  };

  const handleDeleteDepartment = async () => {
    if (!confirmDelete) return;
    setDeleting(confirmDelete.id); setDelError(null);
    try {
      const r = await authFetch(`${API}/api/departments/${confirmDelete.id}`, { method: 'DELETE' });
      if (r.ok) {
        setConfirmDelete(null);
        setNote({ ok: true, text: `${confirmDelete.name} removed from the catalogue.` });
        fetchDepartments();
      } else {
        setDelError(await readError(r, 'Deletion failed — the department could not be removed.'));
      }
    } catch (error) {
      console.error('Error deleting department:', error);
      setDelError('Network error occurred.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Configuration"
        title="Departments"
        subtitle="All department codes on record — the full catalogue the broadsheet reports draw from."
        actions={<Button icon={Building2} onClick={() => setIsModalOpen(true)}>Add department</Button>}
      />

      <div className={classes.toolbar}>
        <TextInput
          className={classes.search}
          placeholder="Search departments…"
          leftSection={<IconSearch size={15} />}
          value={query}
          onChange={(e) => setQuery(e?.target?.value ?? e)}
          aria-label="Search departments"
        />
        <div className={classes.count}>{departments.length} codes</div>
      </div>

      {note && (
        <Alert
          color={note.ok ? 'green' : 'red'}
          variant="light"
          radius="md"
          mb="md"
          icon={note.ok ? undefined : <IconAlertTriangle size={16} />}
          className={classes.noteText}
        >
          {note.text}
        </Alert>
      )}

      <Reveal>
        <Paper withBorder radius="lg" className={classes.sheet}>
          <Table.ScrollContainer minWidth={680}>
            <Table verticalSpacing="sm" horizontalSpacing="md">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th className={classes.indexCol}>No.</Table.Th>
                  <Table.Th>Department</Table.Th>
                  <Table.Th>Practical grouping</Table.Th>
                  <Table.Th>Teaching 1</Table.Th>
                  <Table.Th>Teaching 2</Table.Th>
                  <Table.Th className={classes.actions}>Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filtered.length > 0 ? filtered.map((d, idx) => (
                  <Table.Tr key={idx}>
                    <Table.Td><span className={classes.code}>{String(idx + 1).padStart(2, '0')}</span></Table.Td>
                    <Table.Td><span className={classes.name}>{d.name}</span></Table.Td>
                    <Table.Td><span className={classes.muted}>{d.practical_grouping || '—'}</span></Table.Td>
                    <Table.Td><span className={classes.muted}>{d.teaching_1 || '—'}</span></Table.Td>
                    <Table.Td><span className={classes.muted}>{d.teaching_2 || '—'}</span></Table.Td>
                    <Table.Td className={classes.actions}>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <ActionIcon
                          variant="subtle"
                          className={classes.editBtn}
                          aria-label="Edit department"
                          title="Edit"
                          onClick={() => openEdit(d)}
                        ><Pencil size={15} /></ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          className={classes.delBtn}
                          aria-label="Delete department"
                          title="Delete"
                          disabled={deleting === d.id}
                          onClick={() => { setConfirmDelete(d); setDelError(null); }}
                        ><Trash2 size={15} /></ActionIcon>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                )) : (
                  <Table.Tr><Table.Td colSpan={6}>
                    <EmptyState icon={Building2} title="No departments found" hint="Clear the search, or add a new department code." />
                  </Table.Td></Table.Tr>
                )}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      </Reveal>

      <Modal open={isModalOpen} onClose={closeModal} title={editing ? 'Edit department' : 'New department'}>
        <form onSubmit={handleSave}>
          <Stack gap="md">
            <div>
              <TextInput
                label="Department code"
                type="text"
                required
                placeholder="e.g. PES"
                value={deptData.name}
                readOnly={!!editing}
                onChange={(e) => setDeptData({ ...deptData, name: e?.target?.value ?? e })}
                styles={{ input: { fontFamily: 'var(--jp-font-mono)' } }}
              />
              {editing && (
                <p className={classes.formNote}>
                  The catalogue matches departments by name, so renaming isn't supported. The grouping fields are
                  prefilled from what's on record — only change the ones you mean to update.
                </p>
              )}
            </div>
            <TextInput
              label="Practical grouping"
              type="text"
              value={deptData.practical_grouping}
              onChange={(e) => setDeptData({ ...deptData, practical_grouping: e?.target?.value ?? e })}
            />
            <SimpleGrid cols={2} spacing="md">
              <TextInput
                label="Teaching 1"
                type="text"
                value={deptData.teaching_1}
                onChange={(e) => setDeptData({ ...deptData, teaching_1: e?.target?.value ?? e })}
              />
              <TextInput
                label="Teaching 2"
                type="text"
                value={deptData.teaching_2}
                onChange={(e) => setDeptData({ ...deptData, teaching_2: e?.target?.value ?? e })}
              />
            </SimpleGrid>
            <Group justify="flex-end" gap="sm" pt="md">
              <Button variant="ghost" type="button" onClick={closeModal}>Cancel</Button>
              <Button type="submit" disabled={busy === 'save'}>
                {busy === 'save' ? 'Saving…' : editing ? 'Save changes' : 'Save department'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete department">
        <Text size="sm" className={classes.confirmText}>
          Delete <span className={classes.name}>{confirmDelete?.name}</span> from the catalogue?
          Courses and registrations that still point at it can be left orphaned.{' '}
          <span className={classes.dangerStrong}>Deletion cannot be undone.</span>
        </Text>
        {delError && (
          <Alert color="red" variant="light" radius="md" mt="md">{delError}</Alert>
        )}
        <Group justify="flex-end" gap="sm" pt="md">
          <Button variant="ghost" type="button" onClick={() => setConfirmDelete(null)} disabled={!!deleting}>Cancel</Button>
          <Button variant="danger" onClick={handleDeleteDepartment} disabled={!!deleting}>
            {deleting ? 'Deleting…' : 'Delete department'}
          </Button>
        </Group>
      </Modal>
    </div>
  );
}
