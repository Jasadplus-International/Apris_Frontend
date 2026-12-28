import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ActionIcon, Alert, Select, SimpleGrid, Stack, Text, TextInput, Textarea,
} from '@mantine/core';
import {
  IconUserPlus as UserPlus, IconPencil as Pencil,
  IconTrash as Trash2, IconSearch as Search, IconCircleCheck as CheckCircle2,
} from '@tabler/icons-react';
import { useMediaQuery } from '@mantine/hooks';
import { PageHeader, Modal, Button, Reveal } from '../components/ui';
import DataGrid from '../components/DataGrid';
import { API, authFetch } from '../lib/api';
import classes from './StudentRegistry.module.css';


const emptyStudent = {
  matric_no: '', surname: '', first_name: '', middle_name: '',
  sex: '', date_of_birth: '', address: '', telephone: '',
  current_level: '', department_id: ''
};

export default function StudentRegistry() {
  const PAGE = 300;
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newStudent, setNewStudent] = useState(emptyStudent);
  const [confirmDelete, setConfirmDelete] = useState(null); // student row pending deletion
  const [deleting, setDeleting] = useState(null); // id of the row being deleted
  const [delError, setDelError] = useState(null);
  const [editing, setEditing] = useState(null); // student row being edited
  const [formError, setFormError] = useState(null);
  const [note, setNote] = useState(null);
  const reduce = useReducedMotion();
  const compact = useMediaQuery('(max-width: 640px)');

  // Paginated + server-side search (a 16k-row single render freezes the browser)
  const fetchStudents = async (q = '', offset = 0, append = false) => {
    setSearching(true);
    try {
      const params = new URLSearchParams({ q, limit: String(PAGE), offset: String(offset) });
      const data = await (await authFetch(`${API}/api/students?${params.toString()}`)).json();
      const list = Array.isArray(data?.students) ? data.students : [];
      setTotal(typeof data?.total === 'number' ? data.total : list.length);
      setStudents(append ? [...students, ...list] : list);
      setHasMore(offset + list.length < (data?.total ?? 0));
    } catch (error) {
      console.error("Error fetching students:", error);
      if (!append) setStudents([]);
    } finally {
      setSearching(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await authFetch(`${API}/api/departments`);
      const data = await response.json();
      setDepartments(Array.isArray(data) ? data : []);
    } catch {
      setDepartments([]);
    }
  };

  React.useEffect(() => { fetchStudents(); fetchDepartments(); }, []);

  // debounce server-side search
  React.useEffect(() => {
    const t = setTimeout(() => fetchStudents(query, 0, false), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const filtered = students; // search happens on the server now

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await authFetch(`${API}/api/students/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStudent),
      });
      if (response.ok) {
        setIsModalOpen(false);
        setNewStudent(emptyStudent);
        fetchStudents(query, 0, false);
      } else {
        const err = await response.json();
        alert("Error: " + (err.detail || "Unknown error"));
      }
    } catch {
      alert("Could not save the student. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const set = (k) => (e) => setNewStudent({ ...newStudent, [k]: e.target.value });

  // Mantine Select hands back the value itself (a string, or null when cleared),
  // so selections keep the same stored shape the native <select> produced.
  const pick = (k) => (value) => setNewStudent({ ...newStudent, [k]: value ?? '' });

  // Legacy rows keep sex as 'F'/'M' and dates as dd.mm.yyyy — show them in the
  // modal's vocabulary, but send the stored value back if the field is untouched.
  const shownSex = (raw) => (raw === 'F' ? 'Female' : raw === 'M' ? 'Male' : (raw || ''));

  const openEdit = (s) => {
    setEditing(s);
    setFormError(null);
    setNewStudent({
      matric_no: s.matric_no ?? '',
      surname: s.surname ?? '',
      // first_name_raw is the stored value (legacy rows store 'Unknown' and the
      // GET maps it to '') — edit from the raw so an untouched save is a no-op
      first_name: s.first_name_raw ?? s.first_name ?? '',
      middle_name: s.middle_name ?? '',
      sex: shownSex(s.sex),
      date_of_birth: s.date_of_birth ?? '',
      address: s.address ?? '',
      telephone: s.telephone ?? '',
      current_level: s.level ?? '',
      department_id: s.department_id != null ? String(s.department_id) : '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditing(null);
    setFormError(null);
    setNewStudent(emptyStudent);
  };

  const handleEditStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        matric_no: String(newStudent.matric_no ?? ''),
        surname: String(newStudent.surname ?? ''),
        first_name: String(newStudent.first_name ?? ''),
        middle_name: String(newStudent.middle_name ?? ''),
        // untouched sex/dob round-trip as stored ('F', 'dd.mm.yyyy'), not as shown
        sex: String(newStudent.sex ?? '') === shownSex(editing?.sex)
          ? String(editing?.sex ?? '') : String(newStudent.sex ?? ''),
        date_of_birth: String(newStudent.date_of_birth ?? ''),
        address: String(newStudent.address ?? ''),
        telephone: String(newStudent.telephone ?? ''),
        current_level: String(newStudent.current_level ?? ''),
      };
      // placeholder select means no department was chosen — omit the field so
      // the backend leaves the stored department_id untouched
      if (newStudent.department_id !== '') {
        body.department_id = String(newStudent.department_id);
      }
      const response = await authFetch(`${API}/api/students/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        closeModal();
        setNote({ ok: true, text: `${body.matric_no} updated in the register.` });
        fetchStudents(query, 0, false);
      } else {
        setFormError(await readError(response, 'Update failed — check the values and try again.'));
      }
    } catch (error) {
      console.error("Error updating student:", error);
      setFormError('Could not save the changes. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!confirmDelete) return;
    setDeleting(confirmDelete.id); setDelError(null);
    try {
      const r = await authFetch(`${API}/api/students/${confirmDelete.id}`, { method: 'DELETE' });
      if (r.ok) {
        setConfirmDelete(null);
        setNote({ ok: true, text: `${confirmDelete.matric_no} removed from the register.` });
        fetchStudents(query, 0, false);
      } else {
        setDelError(await readError(r, 'Deletion failed — the student record could not be removed.'));
      }
    } catch (error) {
      console.error("Error deleting student:", error);
      setDelError('Could not delete the record. Check your connection and try again.');
    } finally {
      setDeleting(null);
    }
  };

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

  const columns = [
    {
      field: 'matric_no',
      headerName: 'Matric No',
      flex: 0,
      width: 200,
      minWidth: 170,
      cellRenderer: (p) => (
        <Text ff="var(--jp-font-mono)" size="sm" fw={500} className={classes.matric}>{p.value}</Text>
      ),
    },
    {
      colId: 'full_name',
      headerName: 'Full name',
      flex: 1,
      valueGetter: (p) =>
        `${p.data.surname} ${p.data.first_name} ${p.data.name || ''}`.trim().replace(/,$/, ''),
      cellRenderer: (p) => (
        <div className={classes.nameCell}>
          <span className={classes.studentName}>{p.value}</span>
          <span className={classes.mobileMatric}>{p.data.matric_no}</span>
        </div>
      ),
    },
    {
      field: 'level',
      headerName: 'Level',
      flex: 0,
      width: 110,
      minWidth: 100,
      cellRenderer: (p) => (
        <Text ff="var(--jp-font-mono)" size="sm" c="dimmed">{p.value || '—'}</Text>
      ),
    },
    {
      colId: 'actions',
      headerName: 'Actions',
      pinned: 'right',
      headerClass: 'jp-actions-header',
      flex: 0,
      sortable: false,
      resizable: false,
      width: 96,
      minWidth: 96,
      cellClass: classes.actionsCell,
      cellRenderer: (p) => (
        <div className={classes.rowActions}>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`Edit ${p.data.matric_no}`}
            title="Edit"
            onClick={() => openEdit(p.data)}
          >
            <Pencil size={15} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="red"
            aria-label={`Delete ${p.data.matric_no}`}
            title="Delete"
            disabled={deleting === p.data.id}
            onClick={() => { setConfirmDelete(p.data); setDelError(null); }}
          >
            <Trash2 size={15} />
          </ActionIcon>
        </div>
      ),
    },
  ].filter((c) => !compact || ['full_name', 'actions'].includes(c.field || c.colId));

  return (
    <div>
      <PageHeader
        eyebrow="Registry"
        title="Student Registry"
        subtitle="The official enrolment records register."
        actions={
          <>
            <Button variant="ghost" icon={UserPlus} onClick={() => setIsModalOpen(true)}>Add student</Button>
          </>
        }
      />

      {/* Search + count */}
      <div className={classes.toolbar}>
        <TextInput
          className={classes.search}
          placeholder="Search matric no, name, level…"
          aria-label="Search matric no, name or level"
          leftSection={<Search size={15} />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className={classes.count}>
          {total.toLocaleString()} records
        </div>
      </div>

      {note && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
          className={classes.noteWrap}
        >
          <Alert
            radius="md"
            variant="light"
            color={note.ok ? 'green' : 'red'}
            icon={note.ok ? <CheckCircle2 size={16} /> : undefined}
          >
            {note.text}
          </Alert>
        </motion.div>
      )}

      <Reveal>
        <DataGrid
          rowData={filtered}
          height={560}
          columnDefs={columns}
          emptyTitle={searching ? 'Searching…' : 'No students found'}
          emptyHint={searching ? '' : 'Add the first enrolment record, or clear the search.'}
        />
        {hasMore && (
          <div className={classes.more}>
            <Button variant="ghost" onClick={() => fetchStudents(query, students.length, true)} disabled={searching}>
              {searching ? 'Loading…' : `Load more (${students.length.toLocaleString()} of ${total.toLocaleString()} shown)`}
            </Button>
          </div>
        )}
      </Reveal>

      <Modal open={isModalOpen} onClose={closeModal} title={editing ? 'Edit student record' : 'New student record'} wide>
        <form onSubmit={editing ? handleEditStudent : handleAddStudent}>
          <Stack gap="sm">
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <div className={classes.span2}>
                <TextInput
                  label="Matric number"
                  required
                  ff="var(--jp-font-mono)"
                  placeholder="e.g. 13/PDBED/30287"
                  value={newStudent.matric_no}
                  onChange={set('matric_no')}
                />
                {editing && (
                  <Text size="xs" c="dimmed" mt={6}>The matric number must remain unique across the register.</Text>
                )}
              </div>
              <TextInput
                label="Surname"
                required
                value={newStudent.surname}
                onChange={set('surname')}
              />
              <TextInput
                label="First name"
                required
                value={newStudent.first_name}
                onChange={set('first_name')}
              />
              <TextInput
                label="Middle name"
                value={newStudent.middle_name}
                onChange={set('middle_name')}
              />
              <Select
                label="Gender"
                placeholder="Select…"
                data={[
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' },
                ]}
                value={newStudent.sex || null}
                onChange={pick('sex')}
              />
              <div>
                {editing ? (
                  <TextInput
                    label="Date of birth"
                    ff="var(--jp-font-mono)"
                    title="Stored as dd.mm.yyyy"
                    value={newStudent.date_of_birth}
                    onChange={set('date_of_birth')}
                  />
                ) : (
                  <TextInput
                    label="Date of birth"
                    type="date"
                    value={newStudent.date_of_birth}
                    onChange={set('date_of_birth')}
                  />
                )}
                {editing && (
                  <Text size="xs" c="dimmed" mt={6}>Legacy rows store dates as dd.mm.yyyy — leave as shown unless correcting.</Text>
                )}
              </div>
              <TextInput
                label="Telephone"
                value={newStudent.telephone}
                onChange={set('telephone')}
              />
              <div className={classes.span2}>
                <Textarea
                  label="Address"
                  minRows={2}
                  value={newStudent.address}
                  onChange={set('address')}
                />
              </div>
              <TextInput
                label="Current level"
                placeholder="e.g. NCE 1"
                value={newStudent.current_level}
                onChange={set('current_level')}
              />
              <Select
                label="Department"
                placeholder="Select department…"
                data={departments.map((d) => ({ value: String(d.id), label: d.name }))}
                value={newStudent.department_id === '' ? null : String(newStudent.department_id)}
                onChange={pick('department_id')}
              />
            </SimpleGrid>
            {formError && (
              <Alert color="red" variant="light" radius="md">{formError}</Alert>
            )}
            <div className={classes.formActions}>
              <Button variant="ghost" type="button" onClick={closeModal}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save student'}</Button>
            </div>
          </Stack>
        </form>
      </Modal>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete student record">
        <Text size="sm" className={classes.confirmText}>
          Delete <span className={classes.confirmId}>{confirmDelete?.matric_no}</span>
          {confirmDelete ? <> — <span className={classes.confirmName}>{`${confirmDelete.surname} ${confirmDelete.first_name}`.trim()}</span></> : null}?
          The record is permanently removed from the register and this cannot be recovered.{' '}
          <span className={classes.confirmWarn}>Deletion cannot be undone.</span>
        </Text>
        {delError && (
          <Alert color="red" variant="light" radius="md" mt="md">{delError}</Alert>
        )}
        <div className={classes.formActions}>
          <Button variant="ghost" type="button" onClick={() => setConfirmDelete(null)} disabled={!!deleting}>Cancel</Button>
          <Button variant="danger" onClick={handleDeleteStudent} disabled={!!deleting}>{deleting ? 'Deleting…' : 'Delete student'}</Button>
        </div>
      </Modal>
    </div>
  );
}
