import { useEffect, useState } from 'react';
import {
  Badge, Group, Paper, SimpleGrid, Text,
} from '@mantine/core';
import {
  IconUsers as Users, IconStack2 as Layers, IconBook as BookOpen, IconSchool as School,
  IconSparkles as Sparkles, IconClipboardText as ClipboardEdit, IconArrowRight as ArrowRight,
  IconUsersGroup as Users2, IconRosetteDiscountCheck as BadgeCheck,
} from '@tabler/icons-react';
import { PageHeader, StatCard, Spinner, Button } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import classes from './DashboardPage.module.css';

const STATUS_LABELS = {
  not_started: ['Not started', 'neutral'],
  draft: ['Draft', 'neutral'],
  submitted: ['Awaiting review', 'info'],
  under_review: ['Under review', 'info'],
  returned: ['Returned to me', 'warning'],
  approved: ['Approved', 'success'],
  published: ['Published', 'success'],
};

const TONE_COLORS = {
  neutral: 'gray',
  info: 'blue',
  warning: 'yellow',
  success: 'green',
};

/** Secondary school dashboard — the school portal's home page.
 *  Students: their own records. Teachers: their classes and marks status.
 *  Admins: the school at a glance. */
export default function DashboardPage({ myRole, setActivePage }) {
  if (myRole === 'Teacher') return <TeacherHome setActivePage={setActivePage} />;
  return <AdminHome />;
}

function TeacherHome({ setActivePage }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    authFetch(`${API}/api/secondary/teacher/overview`).then((r) => (r.ok ? r.json() : null)).then(setData);
  }, []);
  if (!data) return <Spinner label="Loading your classes…" />;
  return (
    <div>
      <PageHeader
        eyebrow="School portal · My teaching"
        title="My Classes"
        subtitle={data.session
          ? `${data.session}${data.term ? `, Term ${data.term}` : ''} — your assignments and where each stands.`
          : 'No active session — the school administrator opens one.'}
      />

      {data.form_classes.length > 0 && (
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md" mb="xl">
          {data.form_classes.map((f) => (
            <StatCard key={f.id} icon={Users2} label={`Form class · ${f.class}`} value={f.students} note="students under your care" />
          ))}
        </SimpleGrid>
      )}

      {data.assignments.length === 0 ? (
        <Paper withBorder p="xl" radius="lg">
          <Text size="sm" c="dimmed" ta="center">
            No class subjects assigned to you yet — the school administrator maps subjects to teachers.
          </Text>
        </Paper>
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing="md">
          {data.assignments.map((a) => {
            const [label, tone] = STATUS_LABELS[a.status] || [a.status, 'neutral'];
            return (
              <div key={a.class_subject_id} className={classes.assignCard}>
                <Group justify="space-between" align="flex-start" gap="sm" wrap="nowrap">
                  <div className={classes.assignHead}>
                    <div className={classes.assignSubject}>{a.subject}</div>
                    <div className={classes.assignClass}>{a.class}</div>
                  </div>
                  <Badge color={TONE_COLORS[tone] || 'gray'} variant="light" size="sm" radius="xl" className={classes.statusBadge}>
                    {label}
                  </Badge>
                </Group>
                <Group gap={6} mt="md" wrap="nowrap" className={classes.marksRow}>
                  <BadgeCheck size={13} /> {a.marks} mark{a.marks === 1 ? '' : 's'} recorded ·{' '}
                  {a.students} student{a.students === 1 ? '' : 's'}
                </Group>
                <Button variant="ghost" className={classes.entryButton} icon={ClipboardEdit}
                  onClick={() => setActivePage('scores')}>
                  Open entry grid <ArrowRight size={14} />
                </Button>
              </div>
            );
          })}
        </SimpleGrid>
      )}
    </div>
  );
}

function AdminHome() {
  const [data, setData] = useState(null);
  const [currentTerm, setCurrentTerm] = useState(null);
  useEffect(() => {
    (async () => {
      const [sr, cr, subr, ser] = await Promise.all([
        authFetch(`${API}/api/secondary/students?limit=1`),
        authFetch(`${API}/api/secondary/classes`),
        authFetch(`${API}/api/secondary/subjects`),
        authFetch(`${API}/api/secondary/sessions`),
      ]);
      const out = {};
      if (sr.ok) out.students = (await sr.json()).total || 0;
      if (cr.ok) out.classes = (await cr.json()).length;
      if (subr.ok) out.subjects = (await subr.json()).length;
      if (ser.ok) {
        const sessions = await ser.json();
        const active = sessions.find((s) => s.is_active) || sessions[0];
        const term = (active?.terms || []).find((t) => t.is_current);
        setCurrentTerm(term && active ? { session: active.session_name, term: term.term_number } : null);
      }
      setData(out);
    })();
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="School portal · Overview"
        title="Dashboard"
        subtitle={currentTerm
          ? `Working term: ${currentTerm.session}${currentTerm.term ? `, Term ${currentTerm.term}` : ''}.`
          : 'School records at a glance.'}
      />
      {!data ? <Spinner label="Loading school figures…" /> : (
        <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="md">
          <StatCard icon={Users} label="Enrolled students" value={data.students ?? 0} accent />
          <StatCard icon={Layers} label="Class arms" value={data.classes ?? 0} note="JSS & SSS arms in use" />
          <StatCard icon={BookOpen} label="Subjects offered" value={data.subjects ?? 0} />
        </SimpleGrid>
      )}

      <Paper withBorder p="lg" radius="lg" mt="xl">
        <h3 className={classes.flowTitle}>The flow, end to end</h3>
        <ol className={classes.flowList}>
          <li><b>Student Registry</b> — enrol students one by one or by CSV import.</li>
          <li><b>Score Entry</b> — teachers key in CA and exam marks and submit.</li>
          <li><b>Review &amp; Publishing</b> — the exam officer approves every batch.</li>
          <li><b>Report Cards</b> — publish, print, and the student portal lights up.</li>
          <li><b>Affective &amp; Remarks</b> — ratings, remarks and attendance round the card out.</li>
        </ol>
      </Paper>
      <Text className={classes.footNote}>
        <School size={12} /> <Sparkles size={12} /> Every figure on this page reads the school's own database — nothing is shared.
      </Text>
    </div>
  );
}
