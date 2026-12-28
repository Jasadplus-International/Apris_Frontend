import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Alert, Paper, SimpleGrid, Skeleton, Text,
} from '@mantine/core';
import {
  IconUsers, IconBuilding, IconCalendarEvent, IconAlertTriangle,
  IconFileSpreadsheet, IconSchool, IconArrowRight, IconBook,
} from '@tabler/icons-react';
import { PageHeader, StatCard, CountUp } from '../components/ui';
import { API, APIReady, authFetch } from '../lib/api';
import { useInstitution, onInstitutionChanged } from '../lib/useInstitution';
import classes from './DashboardHome.module.css';

export default function DashboardHome() {
  const [stats, setStats] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const inst = useInstitution();
  const reduce = useReducedMotion();

  useEffect(() => {
    const load = async () => {
      try {
        // Wait for the API-base probe (localhost -> 127.0.0.1 -> [::1] fallback)
        await APIReady;
        // The old db-check endpoint is SUPERADMIN-only, so a university Admin
        // always got 403 and the dashboard reported 0 students. The registry
        // endpoint returns the same total and is readable by every staff role.
        const [studentPage, depts, sess, courses] = await Promise.all([
          authFetch(`${API}/api/students?limit=1&offset=0`).then(r => (r.ok ? r.json() : null)),
          authFetch(`${API}/api/departments`).then(r => r.json()),
          authFetch(`${API}/api/sessions`).then(r => r.json()),
          authFetch(`${API}/api/courses`).then(r => r.json()),
        ]);
        setStats({
          students: studentPage?.total ?? 0,
          db: '—',
          departments: Array.isArray(depts) ? depts.length : 0,
          deptNames: Array.isArray(depts) ? depts.slice(0, 5) : [],
          sessions: Array.isArray(sess) ? sess.length : 0,
          courses: Array.isArray(courses) ? courses.length : 0,
          // only the session the institution flags current; never assume the
          // newest name is live (legacy data may have no flag set at all)
          current: Array.isArray(sess) ? (sess.find(s => s.is_current) || null) : null,
          sessionRange: (() => {
            const names = (Array.isArray(sess) ? sess : [])
              .map(s => s.name).filter(Boolean).sort();
            return names.length ? `${names[0]} → ${names[names.length - 1]}` : '—';
          })(),
        });
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      }
    };
    load();
    // re-read the numbers when another page activates a different university
    return onInstitutionChanged(load);
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Academic Records Office"
        title="Dashboard"
        subtitle="Live overview of the records database: registry, departments, sessions and carry-over pipeline."
      />

      {/* Hero band — current session, the operating state of the system */}
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        className={classes.hero}
        aria-label="Current academic session"
      >
        <div className={classes.heroMain}>
          {/* Institution identity — this university's own crest and name */}
          <div className={classes.crestRow}>
            {inst.logo_src ? (
              <img
                src={inst.logo_src}
                alt={`${inst.caps_name || 'Institution'} logo`}
                className={classes.crest}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <span className={classes.crestFallback} aria-hidden="true">
                <IconSchool size={20} stroke={1.8} />
              </span>
            )}
            <span className={classes.instName}>
              {inst.caps_name || 'University Records'}
            </span>
          </div>

          <div className={classes.sessionRow}>
            <span className={classes.liveDot} aria-hidden="true" />
            <span className={classes.sessionLabel}>Current session</span>
          </div>
          <div className={classes.sessionName}>
            {stats ? (stats.current?.name || 'Not set') : 'Loading…'}
          </div>
          <div className={classes.sessionMeta}>
            {stats
              ? (stats.current
                ? `${stats.sessions} academic session${stats.sessions === 1 ? '' : 's'} on record`
                : `No session flagged current · ${stats.sessions} on record`)
              : '…'}
          </div>
        </div>

        <div className={classes.heroStats}>
          <div>
            <div className={classes.heroStatValue}>
              <CountUp value={stats?.students ?? 0} />
            </div>
            <div className={classes.heroStatLabel}>Students</div>
          </div>
          <div>
            <div className={classes.heroStatValue}>
              <CountUp value={stats?.departments ?? 0} />
            </div>
            <div className={classes.heroStatLabel}>Departments</div>
          </div>
          <div>
            <div className={classes.heroStatValue}>
              <CountUp value={stats?.sessions ?? 0} />
            </div>
            <div className={classes.heroStatLabel}>Sessions</div>
          </div>
        </div>
      </motion.section>

      {loadFailed && (
        <Alert
          color="red"
          variant="light"
          radius="md"
          mb="md"
          icon={<IconAlertTriangle size={17} />}
        >
          The records server could not be reached — reload the page, or contact your administrator if this persists.
        </Alert>
      )}

      {/* Quick actions into each workflow */}
      <SimpleGrid cols={{ base: 1, sm: 2, xl: 4 }} spacing="lg">
        <StatCard icon={IconUsers} label="Student Registry" value={stats?.students ?? 0} note="Enrolment records live" delay={0.05} />
        <StatCard icon={IconBuilding} label="Departments" value={stats?.departments ?? 0} note="Full department codes" delay={0.12} />
        <StatCard icon={IconCalendarEvent} label="Sessions" value={stats?.sessions ?? 0} note={stats?.sessionRange ?? '—'} delay={0.19} />
        <StatCard icon={IconBook} label="Courses" value={stats?.courses ?? 0} note="On the course catalogue" delay={0.26} />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg" mt="lg">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.28, duration: reduce ? 0 : 0.4 }}
        >
          <Paper withBorder p="lg" h="100%">
            <h2 className={classes.sectionTitle}>Workflows</h2>
            <div className={classes.workflowList}>
              {[
                { icon: IconSchool, t: 'Student Registry', d: 'Add and maintain every enrolment record', to: 'students' },
                { icon: IconFileSpreadsheet, t: 'Result Entry', d: 'Enter course work and exam scores with live grading', to: 'results' },
                { icon: IconFileSpreadsheet, t: 'BroadSheet Manager', d: 'Generate the official three-file report bundle', to: 'broadsheet' },
                { icon: IconFileSpreadsheet, t: 'Transcripts', d: 'Official per-student transcript and session slips', to: 'transcript' },
              ].map((w) => (
                <button
                  key={w.t}
                  type="button"
                  onClick={() => w.to && window.dispatchEvent(new CustomEvent('arpis-navigate', { detail: w.to }))}
                  className={classes.workflow}
                >
                  <span className={classes.workflowIcon}>
                    <w.icon size={17} stroke={2} />
                  </span>
                  <span className={classes.workflowText}>
                    <span className={classes.workflowTitle}>{w.t}</span>
                    <span className={classes.workflowDesc}>{w.d}</span>
                  </span>
                  <IconArrowRight size={15} className={classes.workflowArrow} />
                </button>
              ))}
            </div>
          </Paper>
        </motion.div>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.34, duration: reduce ? 0 : 0.4 }}
        >
          <Paper withBorder p="lg" h="100%">
            <h2 className={classes.sectionTitle}>Departments on record</h2>
            <div className={classes.deptList}>
              {stats
                ? stats.deptNames.map((d, i) => (
                  <div key={i} className={classes.deptRow}>
                    <span className={classes.deptIndex}>{String(i + 1).padStart(2, '0')}</span>
                    <span className={classes.deptRule} />
                    <span className={classes.deptName}>{d?.name || '…'}</span>
                  </div>
                ))
                : [0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className={classes.deptRow}>
                    <span className={classes.deptIndex}>{String(i + 1).padStart(2, '0')}</span>
                    <Skeleton height={1} style={{ flex: 1 }} />
                    <Skeleton height={12} width={120} radius="sm" />
                  </div>
                ))}
            </div>
            {stats && (
              <Text className={classes.deptNote}>
                {stats.departments > 5 ? `and ${stats.departments - 5} more — see Departments.` : ''}
              </Text>
            )}
          </Paper>
        </motion.div>
      </SimpleGrid>
    </div>
  );
}
