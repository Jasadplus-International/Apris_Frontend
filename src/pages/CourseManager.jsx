import { useState, useEffect } from 'react';
import {
  ActionIcon, Group, Paper, Stack, Table, TextInput,
} from '@mantine/core';
import {
  IconBook as BookOpen, IconPencil as Pencil, IconTrash as Trash2, IconSearch,
} from '@tabler/icons-react';
import { PageHeader, Modal, Button, EmptyState, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import classes from './CourseManager.module.css';

const emptyCourse = { id: null, code: '', description: '', units: '' };

export default function CourseManager() {
  const [courses, setCourses] = useState([]);
  const [query, setQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(emptyCourse);

  const fetchCourses = async () => {
    try {
      const data = await (await authFetch(`${API}/api/courses`)).json();
      setCourses(Array.isArray(data) ? data : []);
    } catch (e) { console.error('Error fetching courses:', e); setCourses([]); }
  };

  useEffect(() => { fetchCourses(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const response = await authFetch(`${API}/api/courses/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: form.id, code: form.code, description: form.description, units: form.units }),
      });
      if (response.ok) {
        setIsModalOpen(false);
        setForm(emptyCourse);
        fetchCourses();
      } else {
        const err = await response.json();
        alert('Save failed: ' + (err?.detail || 'unknown'));
      }
    } catch { alert('Network error occurred.'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this course? Registrations pointing at it will also be removed.')) return;
    try {
      await authFetch(`${API}/api/courses/${id}`, { method: 'DELETE' });
      fetchCourses();
    } catch { alert('Network error occurred.'); }
  };

  const filtered = courses.filter(c =>
    !query || `${c.code} ${c.description}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Courses"
        subtitle="The course catalogue — codes, titles and credit units used by every report."
        actions={<Button icon={BookOpen} onClick={() => { setForm(emptyCourse); setIsModalOpen(true); }}>Add course</Button>}
      />

      <div className={classes.toolbar}>
        <TextInput
          className={classes.search}
          placeholder="Search course code or title…"
          leftSection={<IconSearch size={15} />}
          value={query}
          onChange={(e) => setQuery(e?.target?.value ?? e)}
          aria-label="Search courses"
        />
        <div className={classes.count}>{courses.length} courses</div>
      </div>

      <Reveal>
        <Paper withBorder radius="lg" className={classes.sheet}>
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing="sm" horizontalSpacing="md">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Code</Table.Th>
                  <Table.Th>Description</Table.Th>
                  <Table.Th className={classes.center}>Credit units</Table.Th>
                  <Table.Th className={classes.actions}>Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filtered.length > 0 ? filtered.map((c, idx) => (
                  <Table.Tr key={idx}>
                    <Table.Td><span className={classes.code}>{c.code}</span></Table.Td>
                    <Table.Td><span className={classes.desc}>{c.description || '—'}</span></Table.Td>
                    <Table.Td className={classes.center}>
                      <span className={classes.units}>{c.units ?? '—'}</span>
                    </Table.Td>
                    <Table.Td className={classes.actions}>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <ActionIcon
                          variant="subtle"
                          className={classes.editBtn}
                          aria-label="Edit course"
                          title="Edit"
                          onClick={() => { setForm({ id: c.id, code: c.code, description: c.description || '', units: c.units ?? '' }); setIsModalOpen(true); }}
                        ><Pencil size={15} /></ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          className={classes.delBtn}
                          aria-label="Delete course"
                          title="Delete"
                          onClick={() => handleDelete(c.id)}
                        ><Trash2 size={15} /></ActionIcon>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                )) : (
                  <Table.Tr><Table.Td colSpan={4}>
                    <EmptyState icon={BookOpen} title="No courses found" hint="Add the first course code to the catalogue." />
                  </Table.Td></Table.Tr>
                )}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      </Reveal>

      <Modal open={isModalOpen} onClose={() => setIsModalOpen(false)} title={form.id ? 'Edit course' : 'New course'}>
        <form onSubmit={handleSave}>
          <Stack gap="md">
            <TextInput
              label="Course code"
              type="text"
              required
              placeholder="e.g. EDU 111"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e?.target?.value ?? e })}
              styles={{ input: { fontFamily: 'var(--jp-font-mono)' } }}
            />
            <TextInput
              label="Course description"
              type="text"
              placeholder="Full course title"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e?.target?.value ?? e })}
            />
            <TextInput
              label="Credit units"
              type="number"
              min={0}
              max={20}
              step={1}
              value={form.units}
              onChange={(e) => setForm({ ...form, units: e?.target?.value ?? e })}
            />
            <Group justify="flex-end" gap="sm" pt="md">
              <Button variant="ghost" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="submit">Save course</Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </div>
  );
}
