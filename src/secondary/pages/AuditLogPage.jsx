import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Select, Table, Text, TextInput,
} from '@mantine/core';
import { IconDownload as Download, IconHistory as History } from '@tabler/icons-react';
import { PageHeader, Button, EmptyState, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './AuditLogPage.module.css';

const fmt = (value) => (value === null || value === undefined ? '—' : value);

function csvEscape(value) {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Audit trail — every score change, who made it, and the before/after values.
 * The table is written by the score-save path; this page is the owner's proof.
 */
export default function AuditLogPage() {
  const [classes, setClasses] = useState([]);
  const [terms, setTerms] = useState([]);
  const [classId, setClassId] = useState('');
  const [termId, setTermId] = useState('');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    (async () => {
      const [cr, sr] = await Promise.all([
        authFetch(`${API}/api/secondary/classes`),
        authFetch(`${API}/api/secondary/sessions`),
      ]);
      if (cr.ok) setClasses(await cr.json());
      if (sr.ok) {
        const sessions = await sr.json();
        setTerms(sessions.flatMap((s) => (s.terms || []).map((t) => ({
          ...t,
          label: `${s.session_name} · Term ${t.term_number}`,
        }))));
      }
    })();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ limit: '1000' });
    if (classId) params.set('class_id', classId);
    if (termId) params.set('term_id', termId);
    if (debounced.trim()) params.set('query', debounced.trim());
    try {
      const r = await authFetch(`${API}/api/secondary/audit/scores?${params}`);
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setError(d?.detail || 'The audit trail could not be loaded.');
        setRows([]);
        setCount(0);
        return;
      }
      setRows(d.rows || []);
      setCount(d.count || 0);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, [classId, termId, debounced]);

  useEffect(() => { queueMicrotask(load); }, [load]);

  const classData = useMemo(() => [
    { value: '', label: 'All class arms' },
    ...classes.map((c) => ({ value: String(c.id), label: c.display_name })),
  ], [classes]);

  const termData = useMemo(() => [
    { value: '', label: 'All terms' },
    ...terms.map((t) => ({ value: String(t.id), label: t.label })),
  ], [terms]);

  const exportCsv = () => {
    const columns = ['When', 'Student', 'Admission No', 'Class', 'Subject',
      'Component', 'From', 'To', 'Changed by', 'Session', 'Term'];
    const data = rows.map((r) => [
      r.changed_at ? new Date(r.changed_at).toLocaleString('en-GB') : '',
      r.student, r.admission_number, r.class, r.subject, r.component,
      fmt(r.old_score), fmt(r.new_score), r.changed_by, r.session, r.term,
    ]);
    const text = '\ufeff' + [columns, ...data]
      .map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'score-audit.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Administration · Audit"
        title="Score audit trail"
        subtitle="Every mark change, who made it, and the before/after value. Written automatically on every save."
        actions={(
          <Button variant="ghost" icon={Download} onClick={exportCsv} disabled={!rows.length}>
            Export CSV
          </Button>
        )}
      />

      <div className={styles.filters}>
        <TextInput
          placeholder="Search student or admission number…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search the audit trail"
          className={styles.search}
        />
        <Select
          data={classData}
          value={classId}
          onChange={(value) => setClassId(value ?? '')}
          aria-label="Filter by class arm"
          className={styles.filter}
        />
        <Select
          data={termData}
          value={termId}
          onChange={(value) => setTermId(value ?? '')}
          aria-label="Filter by term"
          className={styles.filter}
        />
      </div>

      {error && (
        <Alert color="red" variant="light" radius="md" mb="md">{error}</Alert>
      )}

      {loading ? <Spinner label="Loading the audit trail…" /> : rows.length === 0 ? (
        <EmptyState
          icon={History}
          title="No mark changes recorded"
          hint="Once a teacher edits a saved mark, the before and after values appear here."
        />
      ) : (
        <div className={styles.sheet}>
          <div className={styles.head}>
            <Text size="sm" c="dimmed">
              {rows.length} of {count} change{count === 1 ? '' : 's'}
              {count > rows.length ? ' — narrow the filters to see older ones.' : '.'}
            </Text>
          </div>
          <Table.ScrollContainer minWidth={900}>
            <Table verticalSpacing="xs" horizontalSpacing="md">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>When</Table.Th>
                  <Table.Th>Student</Table.Th>
                  <Table.Th>Class</Table.Th>
                  <Table.Th>Subject</Table.Th>
                  <Table.Th>Component</Table.Th>
                  <Table.Th className={styles.right}>From</Table.Th>
                  <Table.Th className={styles.right}>To</Table.Th>
                  <Table.Th>Changed by</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((r, i) => (
                  <Table.Tr key={`${r.changed_at}-${i}`}>
                    <Table.Td className={styles.when}>
                      {r.changed_at ? new Date(r.changed_at).toLocaleString('en-GB') : '—'}
                    </Table.Td>
                    <Table.Td>
                      <div className={styles.student}>{r.student}</div>
                      <div className={styles.admission}>{r.admission_number}</div>
                    </Table.Td>
                    <Table.Td>{r.class}</Table.Td>
                    <Table.Td>{r.subject}</Table.Td>
                    <Table.Td>{r.component}</Table.Td>
                    <Table.Td className={styles.num}>{fmt(r.old_score)}</Table.Td>
                    <Table.Td className={`${styles.num} ${styles.newScore}`}>{fmt(r.new_score)}</Table.Td>
                    <Table.Td>{r.changed_by || '—'}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          <div className={styles.foot}>
            Term {rows[0]?.term} · {rows[0]?.session}
          </div>
        </div>
      )}
    </div>
  );
}
