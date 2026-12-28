import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ActionIcon, Alert, Badge, Checkbox, Group, Modal as MModal, Paper, Select,
  SimpleGrid, Table, Text, TextInput,
} from '@mantine/core';
import {
  IconStack2 as Layers, IconBook as BookOpen, IconPlus as Plus,
  IconUserCog as UserCog, IconTrash as Trash2, IconPencil as Pencil,
  IconSettings as Settings2, IconX as X, IconUserPlus as UserPlus,
} from '@tabler/icons-react';
import { PageHeader, Button, Modal, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './ClassesPage.module.css';

const LEVELS = ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'];

/**
 * Classes & Subjects — class arms, the subject catalogue, the mapping between
 * them, form teachers and the per-subject teacher assignment that drives every
 * teacher's score-entry grid.
 */
export default function ClassesPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const reduce = useReducedMotion();
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [staff, setStaff] = useState([]);
  const [level, setLevel] = useState('JSS1');
  const [arm, setArm] = useState('');
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [manage, setManage] = useState(null); // { cls, items, loading }
  const [addSubjectId, setAddSubjectId] = useState('');
  const [addTeacherId, setAddTeacherId] = useState('');
  const [subjectEdit, setSubjectEdit] = useState(null); // subject row | { new: true }
  const [subjectForm, setSubjectForm] = useState({ subject_name: '', subject_code: '', is_core: false });
  const [busy, setBusy] = useState('');
  const [banner, setBanner] = useState(null);

  const load = useCallback(async () => {
    const [cr, sr, tr] = await Promise.all([
      authFetch(`${API}/api/secondary/classes`),
      authFetch(`${API}/api/secondary/subjects`),
      authFetch(`${API}/api/secondary/staff`),
    ]);
    if (cr.ok) setClasses(await cr.json());
    if (sr.ok) setSubjects(await sr.json());
    if (tr.ok) setStaff(await tr.json());
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (label, fn, okText) => {
    if (busy) return null;
    setBusy(label);
    try {
      const d = await fn();
      if (d && d.ok === false) { setBanner({ kind: 'err', text: d.detail || 'Action failed.' }); return null; }
      if (okText) setBanner({ kind: 'ok', text: okText });
      return d;
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
      return null;
    } finally {
      setBusy('');
    }
  };

  const addClass = (e) => {
    e.preventDefault();
    if (!arm.trim()) return;
    act('class', async () => {
      const r = await authFetch(`${API}/api/secondary/classes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ class_level: level, class_arm: arm.trim() }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not create the class arm.' };
      }
      setArm('');
      await load();
      return { ok: true };
    }, `${level}${arm.trim()} created.`);
  };

  const addSubject = (e) => {
    e.preventDefault();
    if (subjName.trim().length < 2) return;
    act('subject', async () => {
      const r = await authFetch(`${API}/api/secondary/subjects`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_name: subjName.trim(), subject_code: subjCode.trim() || undefined }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not create the subject.' };
      }
      setSubjName(''); setSubjCode('');
      await load();
      return { ok: true };
    }, 'Subject added to the catalogue.');
  };

  const removeClass = (cls) => {
    if (!window.confirm(`Delete ${cls.display_name}? Class arms with students cannot be deleted.`)) return;
    act('delete-class', async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${cls.id}`, { method: 'DELETE' });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Delete failed.' };
      }
      await load();
      return { ok: true };
    }, `${cls.display_name} removed.`);
  };

  const openManage = async (cls) => {
    setManage({ cls, items: [], loading: true });
    setAddSubjectId(''); setAddTeacherId('');
    try {
      const r = await authFetch(`${API}/api/secondary/classes/${cls.id}/subjects`);
      const items = r.ok ? await r.json() : [];
      setManage((m) => (m && m.cls.id === cls.id ? { ...m, items, loading: false } : m));
    } catch {
      setManage((m) => (m && m.cls.id === cls.id ? { ...m, loading: false } : m));
      setBanner({ kind: 'err', text: 'Could not load the class subjects.' });
    }
  };

  const refreshManage = async () => {
    if (!manage) return;
    const r = await authFetch(`${API}/api/secondary/classes/${manage.cls.id}/subjects`);
    if (r.ok) {
      const items = await r.json();
      setManage((m) => (m ? { ...m, items, loading: false } : m));
    }
    await load();
  };

  const changeFormTeacher = async (teacherId) => {
    if (!manage) return;
    await act('form-teacher', async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${manage.cls.id}/form-teacher`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacher_id: teacherId }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not set the form teacher.' };
      }
      const person = staff.find((p) => String(p.user_id) === String(teacherId));
      setManage((m) => (m ? {
        ...m,
        cls: {
          ...m.cls, form_teacher: teacherId, form_teacher_id: teacherId,
          form_teacher_name: person ? `${person.title ? `${person.title} ` : ''}${person.name}` : '',
        },
      } : m));
      await load();
      return { ok: true };
    }, 'Form teacher set.');
  };

  const assignTeacher = async (cs, teacherId) => {
    await act('assign', async () => {
      const r = await authFetch(`${API}/api/secondary/class-subjects/${cs.class_subject_id}/assign`, {
        method: teacherId ? 'PUT' : 'DELETE',
        headers: teacherId ? { 'Content-Type': 'application/json' } : undefined,
        body: teacherId ? JSON.stringify({ teacher_id: teacherId }) : undefined,
      });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not change the teacher.' };
      }
      await refreshManage();
      return { ok: true };
    }, teacherId ? 'Teacher assigned.' : 'Teacher unassigned.');
  };

  const addToClass = async (e) => {
    e.preventDefault();
    if (!addSubjectId || !manage) return;
    await act('map', async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${manage.cls.id}/subjects`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_id: addSubjectId }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) return { ok: false, detail: d?.detail || 'Could not map the subject.' };
      if (addTeacherId && d?.class_subject_id) {
        await authFetch(`${API}/api/secondary/class-subjects/${d.class_subject_id}/assign`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teacher_id: addTeacherId }),
        });
      }
      setAddSubjectId(''); setAddTeacherId('');
      await refreshManage();
      return { ok: true };
    }, 'Subject added to the class arm.');
  };

  const removeFromClass = async (cs) => {
    if (!manage) return;
    if (!window.confirm(`Remove ${cs.subject_name} from ${manage.cls.display_name}? Subjects with marks cannot be removed.`)) return;
    await act('remove-subject', async () => {
      const r = await authFetch(`${API}/api/secondary/classes/${manage.cls.id}/subjects/${cs.class_subject_id}`, {
        method: 'DELETE',
      });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not remove the subject.' };
      }
      await refreshManage();
      return { ok: true };
    }, `${cs.subject_name} removed from ${manage.cls.display_name}.`);
  };

  const openSubject = (subject) => {
    setSubjectForm({
      subject_name: subject?.subject_name || '',
      subject_code: subject?.subject_code || '',
      is_core: !!subject?.is_core,
    });
    setSubjectEdit(subject || { new: true });
  };

  const saveSubject = async (e) => {
    e.preventDefault();
    if (!subjectEdit || subjectForm.subject_name.trim().length < 2) return;
    const editing = !subjectEdit.new;
    await act('save-subject', async () => {
      const r = await authFetch(
        editing ? `${API}/api/secondary/subjects/${subjectEdit.id}` : `${API}/api/secondary/subjects`,
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject_name: subjectForm.subject_name.trim(),
            subject_code: subjectForm.subject_code.trim(),
            is_core: subjectForm.is_core,
          }),
        });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not save the subject.' };
      }
      setSubjectEdit(null);
      await load();
      return { ok: true };
    }, editing ? 'Subject updated.' : 'Subject added.');
  };

  const deleteSubject = async (subject) => {
    if (!window.confirm(`Delete ${subject.subject_name} from the catalogue? This cannot be undone.`)) return;
    await act('delete-subject', async () => {
      const r = await authFetch(`${API}/api/secondary/subjects/${subject.id}`, { method: 'DELETE' });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        return { ok: false, detail: d?.detail || 'Could not delete the subject.' };
      }
      await load();
      return { ok: true };
    }, `${subject.subject_name} deleted.`);
  };

  const staffData = useMemo(() => [
    { value: '', label: 'Unassigned' },
    ...staff.map((p) => ({
      value: String(p.user_id),
      label: `${p.title ? `${p.title} ` : ''}${p.name}`,
    })),
  ], [staff]);

  const formTeacherData = useMemo(() => [
    { value: '', label: 'Form teacher…' },
    ...staff.map((p) => ({
      value: String(p.user_id),
      label: `${p.title ? `${p.title} ` : ''}${p.name}`,
    })),
  ], [staff]);

  const mappedIds = new Set((manage?.items || []).map((x) => x.subject_id));
  const subjectOptions = subjects
    .filter((s) => !mappedIds.has(String(s.id)))
    .map((s) => ({ value: String(s.id), label: s.subject_name }));

  return (
    <div>
      <PageHeader
        eyebrow="Academics · Setup"
        title="Classes & Subjects"
        subtitle="Class arms, the subject catalogue, and who teaches each subject — the structure every result and every teacher's grid is built on."
      />

      {banner && (
        <Alert mb="md" radius="md" variant="light" color={banner.kind === 'ok' ? 'green' : 'red'}
          withCloseButton={false}>
          {banner.text}
        </Alert>
      )}

      {/* class arms */}
      <Paper withBorder p="lg" radius="lg" mb="md">
        <div className={styles.sectionHead}>
          <Group gap={8} wrap="nowrap">
            <Layers size={16} className={styles.headIcon} />
            <Text className={styles.sectionTitle}>Class arms ({classes.length})</Text>
          </Group>
          {isAdmin && (
            <form onSubmit={addClass} className={styles.inlineForm}>
              <Select
                value={level}
                onChange={(value) => value && setLevel(value)}
                data={LEVELS}
                allowDeselect={false}
                aria-label="Class level"
                className={styles.levelSelect}
              />
              <TextInput
                placeholder="Arm"
                value={arm}
                onChange={(e) => setArm(e.target.value)}
                maxLength={6}
                aria-label="Class arm"
                className={styles.armInput}
              />
              <Button type="submit" icon={Plus} disabled={busy === 'class' || !arm.trim()}>Add</Button>
            </form>
          )}
        </div>
        {classes.length === 0 ? (
          <Text size="sm" c="dimmed" mt="md">No class arms yet — e.g. JSS1 A, SS2 Science.</Text>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="sm" mt="md">
            {classes.map((cls, i) => (
              <motion.div key={cls.id}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : Math.min(i * 0.03, 0.4), ease: [0.22, 1, 0.36, 1] }}
              >
                <Paper withBorder p="sm" radius="lg" className={styles.classCard}>
                  <div className={styles.classMain}>
                    <Text className={styles.className}>{cls.display_name}</Text>
                    <Text className={styles.classMeta}>{cls.students} students</Text>
                    <Text className={styles.classMeta}>
                      Form teacher: {cls.form_teacher_name || 'not set'}
                    </Text>
                  </div>
                  <Group gap={6} wrap="nowrap" className={styles.classActions}>
                    <Button variant="ghost" icon={Settings2} onClick={() => openManage(cls)}>
                      Subjects
                    </Button>
                    {isAdmin && (
                      <ActionIcon
                        variant="subtle" color="gray"
                        aria-label={`Delete ${cls.display_name}`}
                        title="Delete class arm"
                        onClick={() => removeClass(cls)}
                        className={styles.dangerIcon}
                      >
                        <Trash2 size={14} />
                      </ActionIcon>
                    )}
                  </Group>
                </Paper>
              </motion.div>
            ))}
          </SimpleGrid>
        )}
      </Paper>

      {/* subject catalogue */}
      <Paper withBorder p="lg" radius="lg" mb="md">
        <div className={styles.sectionHead}>
          <Group gap={8} wrap="nowrap">
            <BookOpen size={16} className={styles.headIcon} />
            <Text className={styles.sectionTitle}>Subject catalogue ({subjects.length})</Text>
          </Group>
          {isAdmin && (
            <form onSubmit={addSubject} className={styles.inlineForm}>
              <TextInput
                placeholder="Subject name"
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                aria-label="Subject name"
                className={styles.subjectNameInput}
              />
              <TextInput
                placeholder="Code"
                value={subjCode}
                onChange={(e) => setSubjCode(e.target.value)}
                maxLength={8}
                aria-label="Subject code"
                className={styles.armInput}
              />
              <Button type="submit" icon={Plus} disabled={busy === 'subject' || subjName.trim().length < 2}>Add</Button>
            </form>
          )}
        </div>
        {subjects.length > 0 && (
          <div className={styles.chips}>
            {subjects.map((s) => (
              <span key={s.id} className={styles.chip}>
                <span className={styles.chipName}>{s.subject_name}</span>
                {s.subject_code && <span className={styles.chipCode}>{s.subject_code}</span>}
                {s.is_core && <Badge size="xs" radius="xl" className={styles.coreBadge}>core</Badge>}
                {isAdmin && (
                  <span className={styles.chipActions}>
                    <ActionIcon size="xs" variant="subtle" color="gray"
                      aria-label={`Edit ${s.subject_name}`} title="Edit subject"
                      onClick={() => openSubject(s)}>
                      <Pencil size={11} />
                    </ActionIcon>
                    <ActionIcon size="xs" variant="subtle" color="gray"
                      aria-label={`Delete ${s.subject_name}`} title="Delete subject"
                      className={styles.dangerIcon} onClick={() => deleteSubject(s)}>
                      <X size={11} />
                    </ActionIcon>
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
        <Text className={styles.helper}>
          Mapped subjects appear on each class arm's entry grid. Open a class arm's
          <b> Subjects</b> panel to map subjects and assign the teacher who marks them.
        </Text>
      </Paper>

      {/* manage class arm modal */}
      <MModal
        opened={!!manage}
        onClose={() => setManage(null)}
        title={manage ? `${manage.cls.display_name} — subjects & teachers` : ''}
        size="52rem"
        radius="lg"
        centered
        overlayProps={{ backgroundOpacity: 0.45, blur: 3 }}
      >
        {manage && (
          <div className={styles.manageBody}>
            <div className={styles.manageMeta}>
              <Text size="sm" c="dimmed">
                {manage.cls.students} students · {manage.items.length} subject{manage.items.length === 1 ? '' : 's'} mapped
              </Text>
              <Text size="xs" c="dimmed">
                One teacher per subject. The assigned teacher sees this grid in Score Entry.
              </Text>
            </div>
            {isAdmin && (
              <Group gap="sm" align="flex-end" wrap="nowrap" className={styles.formTeacherRow}>
                <UserCog size={15} className={styles.headIcon} />
                <Select
                  label="Form teacher"
                  value={manage.cls.form_teacher_id ? String(manage.cls.form_teacher_id) : ''}
                  onChange={(value) => value && changeFormTeacher(value)}
                  data={formTeacherData}
                  allowDeselect={false}
                  aria-label={`Form teacher for ${manage.cls.display_name}`}
                  className={styles.manageFormTeacher}
                />
              </Group>
            )}
            {manage.loading ? <Spinner label="Loading subjects…" /> : manage.items.length === 0 ? (
              <Text size="sm" c="dimmed" py="md">No subjects mapped to this arm yet.</Text>
            ) : (
              <Table verticalSpacing="xs" horizontalSpacing="sm">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Subject</Table.Th>
                    <Table.Th>Students</Table.Th>
                    <Table.Th>Teacher</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {manage.items.map((cs) => (
                    <Table.Tr key={cs.class_subject_id}>
                      <Table.Td>
                        <span className={styles.subjectCell}>
                          {cs.subject_name}
                          {cs.is_core && <Badge size="xs" radius="xl" className={styles.coreBadge}>core</Badge>}
                        </span>
                      </Table.Td>
                      <Table.Td><Text size="sm" c="dimmed">{cs.students}</Text></Table.Td>
                      <Table.Td>
                        {isAdmin ? (
                          <Select
                            size="xs"
                            value={cs.teacher_id ? String(cs.teacher_id) : ''}
                            onChange={(value) => assignTeacher(cs, value || '')}
                            data={staffData}
                            allowDeselect={false}
                            aria-label={`Teacher for ${cs.subject_name}`}
                            className={styles.manageTeacher}
                            placeholder="Assign teacher"
                          />
                        ) : (
                          <Text size="sm" c={cs.teacher_name ? undefined : 'dimmed'}>
                            {cs.teacher_name || 'Unassigned'}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {isAdmin && (
                          <ActionIcon
                            variant="subtle" color="gray" aria-label={`Remove ${cs.subject_name}`}
                            title="Remove from this class arm" className={styles.dangerIcon}
                            onClick={() => removeFromClass(cs)} disabled={busy === 'remove-subject'}
                          >
                            <Trash2 size={14} />
                          </ActionIcon>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}
            {isAdmin && (
              <form onSubmit={addToClass} className={styles.addRow}>
                <Select
                  placeholder="Add a subject…"
                  data={subjectOptions}
                  value={addSubjectId}
                  onChange={(value) => setAddSubjectId(value || '')}
                  searchable
                  aria-label="Subject to add"
                  className={styles.addSubjectSelect}
                />
                <Select
                  placeholder="Teacher (optional)"
                  data={staffData}
                  value={addTeacherId}
                  onChange={(value) => setAddTeacherId(value || '')}
                  aria-label="Teacher for the new subject"
                  className={styles.addTeacherSelect}
                />
                <Button type="submit" icon={UserPlus} disabled={!addSubjectId || busy === 'map'}>Add to arm</Button>
              </form>
            )}
          </div>
        )}
      </MModal>

      {/* subject edit modal */}
      <Modal
        open={!!subjectEdit}
        onClose={() => setSubjectEdit(null)}
        title={subjectEdit?.new ? 'Add subject' : `Edit ${subjectEdit?.subject_name || ''}`}
      >
        <form onSubmit={saveSubject}>
          <div className={styles.subjectForm}>
            <TextInput
              label="Subject name *"
              value={subjectForm.subject_name}
              onChange={(e) => setSubjectForm({ ...subjectForm, subject_name: e.target.value })}
              autoFocus
            />
            <TextInput
              label="Code"
              value={subjectForm.subject_code}
              onChange={(e) => setSubjectForm({ ...subjectForm, subject_code: e.target.value })}
              maxLength={8}
            />
            <Checkbox
              label="Core subject (counts toward promotion)"
              checked={subjectForm.is_core}
              onChange={(e) => setSubjectForm({ ...subjectForm, is_core: e.currentTarget.checked })}
            />
            <Group justify="flex-end" gap="sm">
              <Button type="button" variant="ghost" onClick={() => setSubjectEdit(null)}>Cancel</Button>
              <Button type="submit" disabled={subjectForm.subject_name.trim().length < 2 || busy === 'save-subject'}>
                {subjectEdit?.new ? 'Add subject' : 'Save changes'}
              </Button>
            </Group>
          </div>
        </form>
      </Modal>
    </div>
  );
}
