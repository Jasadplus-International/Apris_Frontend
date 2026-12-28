import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Anchor, Paper, Select, SimpleGrid, Stack, TextInput,
} from '@mantine/core';
import {
  IconFileSpreadsheet as FileSpreadsheet, IconBook2 as BookOpenText,
  IconStack2 as Layers, IconFileText as FileText, IconLoader2 as Loader2,
  IconDownload as Download, IconEye as Eye, IconListCheck as ListChecks,
} from '@tabler/icons-react';
import { PageHeader, Button, Spinner, EmptyState, Reveal } from '../components/ui';
import { API, authFetch } from '../lib/api';
import { useInstitution } from '../lib/useInstitution';
import classes from './BroadSheetManager.module.css';

export default function BroadSheetManager() {
  const inst = useInstitution();
  const [config, setConfig] = useState({ deptId: '', sessionId: '', level: '', semester: '' });
  const [departments, setDepartments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [levels, setLevels] = useState([]);
  const [courseQuery, setCourseQuery] = useState('');
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [previewData, setPreviewData] = useState(null);
  const [error, setError] = useState(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    (async () => {
      try {
        const [deptRes, sessRes, levelRes] = await Promise.all([
          authFetch(`${API}/api/departments`).then(r => (r.ok ? r.json() : [])),
          authFetch(`${API}/api/results/sessions`).then(r => (r.ok ? r.json() : [])),
          authFetch(`${API}/api/levels`).then(r => (r.ok ? r.json() : [])),
        ]);
        setDepartments(Array.isArray(deptRes) ? deptRes : []);
        setSessions(Array.isArray(sessRes) ? sessRes : []);
        setLevels(Array.isArray(levelRes) ? levelRes : []);
      } catch (err) { console.error('Loading error:', err); }
      finally { setIsLoading(false); }
    })();
  }, []);

  useEffect(() => {
    if (!config.deptId || !config.sessionId || !config.level) return;
    (async () => {
      try {
        const params = new URLSearchParams({
          department_id: config.deptId, session_id: config.sessionId,
          level: config.level, semester: config.semester,
        });
        const res = await authFetch(`${API}/api/results/courses-by-criteria?${params.toString()}`);
        if (res.ok) setCourses(await res.json());
      } catch (err) { console.error('Error loading filtered courses:', err); }
    })();
  }, [config.deptId, config.sessionId, config.level, config.semester]);

  const toggleCourse = (courseId) =>
    setSelectedCourses(prev => prev.includes(courseId) ? prev.filter(id => id !== courseId) : [...prev, courseId]);

  const selectAll = () => setSelectedCourses(courses.map(c => c.id).filter(Boolean));

  const runPreview = async () => {
    if (!config.deptId || !config.sessionId || !config.level) { setError('Select a department, session and level first.'); return; }
    setIsPreviewing(true); setError(null);
    try {
      const params = new URLSearchParams({
        department_id: config.deptId, session_id: config.sessionId,
        level: config.level, semester: config.semester,
      });
      const response = await authFetch(`${API}/api/reports/preview-broadsheet?${params.toString()}`);
      if (response.ok) setPreviewData(await response.json());
      else setError('Preview failed on the server.');
    } catch { setError('Network error while fetching the preview.'); }
    finally { setIsPreviewing(false); }
  };

  const handleDownload = async () => {
    if (!config.deptId || !config.sessionId || !config.level) { setError('Select a department, session and level first.'); return; }
    setIsGenerating(true); setError(null);
    try {
      const response = await authFetch(`${API}/api/reports/download-report-bundle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department_id: config.deptId,
          session_id: config.sessionId,
          level: config.level,
          course_ids: selectedCourses,
          semester: config.semester || null,
        }),
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // name the bundle after the chosen department — not its id
        const deptName = config.deptId === 'ALL' || !departments.some(d => String(d.id) === String(config.deptId))
          ? 'University'
          : departments.find(d => String(d.id) === String(config.deptId)).name;
        a.download = `ReportBundle_${deptName.replace(/[^A-Za-z0-9]+/g, '_')}.zip`;
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        const err = await response.json();
        setError('Bundle failed: ' + (err.detail || 'unknown server error'));
      }
    } catch { setError('Network error while generating the bundle.'); }
    finally { setIsGenerating(false); }
  };

  // Mantine Select hands back the value itself (a string, or null when the
  // choice is cleared) — the stored config keeps the same plain-string shape
  // the native <select> produced. Any criteria change invalidates both the
  // loaded course list and the courses already ticked for the old criteria.
  const sel = (k) => (value) => {
    setConfig(c => ({ ...c, [k]: value ?? '' }));
    setCourses([]);
    setSelectedCourses([]);
  };
  const visibleCourses = courses.filter(c =>
    !courseQuery || `${c.code} ${c.description}`.toLowerCase().includes(courseQuery.toLowerCase()));

  if (isLoading) return <Spinner label="Loading report configurations…" />;

  return (
    <div>
      <PageHeader
        eyebrow="Reports"
        title="BroadSheet Manager"
        subtitle="Official report generation — the three-file report bundle for the registry."
        actions={inst.logo_src ? (
          <div className={classes.logoChip}>
            <img src={inst.logo_src} alt="" className={classes.logoImg} />
            <span className={classes.logoName}>{inst.caps_name}</span>
          </div>
        ) : null}
      />

      {error && (
        <div className={classes.errorBanner}>
          <span className={`stamp ${classes.errorStamp}`}>!</span> {error}
        </div>
      )}

      <div className={classes.layout}>
        {/* Left: selection grid */}
        <div className={classes.col}>
          <Reveal>
            <Paper withBorder p="lg">
              <h3 className={classes.sectionTitle}>Report criteria</h3>
              <SimpleGrid cols={{ base: 1, md: 2, xl: 4 }} spacing="md">
                <Select
                  label="Department"
                  placeholder="Select department…"
                  clearable
                  data={[
                    { value: 'ALL', label: 'All departments (whole university)' },
                    ...(departments || []).map(d => ({ value: String(d.id), label: d.name })),
                  ]}
                  value={config.deptId === '' ? null : config.deptId}
                  onChange={sel('deptId')}
                />
                <Select
                  label="Academic session"
                  placeholder="Select session…"
                  clearable
                  data={(sessions || []).map(s => ({ value: String(s.id), label: s.name }))}
                  value={config.sessionId === '' ? null : config.sessionId}
                  onChange={sel('sessionId')}
                />
                <Select
                  label="Academic level"
                  placeholder="Select level…"
                  clearable
                  data={(levels || []).map(l => ({ value: String(l), label: String(l) }))}
                  value={config.level === '' ? null : config.level}
                  onChange={sel('level')}
                />
                <Select
                  label="Semester"
                  placeholder="Whole session"
                  clearable
                  data={[
                    { value: '1', label: 'Semester 1' },
                    { value: '2', label: 'Semester 2' },
                  ]}
                  value={config.semester === '' ? null : config.semester}
                  onChange={sel('semester')}
                />
              </SimpleGrid>
            </Paper>
          </Reveal>

          <Reveal delay={0.08}>
            <Paper withBorder p="lg">
              <div className={classes.coursesHead}>
                <h3 className={classes.sectionTitleInline}>Courses</h3>
                <div className={classes.coursesTools}>
                  <TextInput
                    className={classes.courseFilter}
                    placeholder="Filter courses…"
                    aria-label="Filter courses"
                    size="xs"
                    value={courseQuery}
                    onChange={(e) => setCourseQuery(e.target.value)}
                  />
                  <Anchor component="button" type="button" fz="xs" fw={600} onClick={selectAll}>
                    Select all
                  </Anchor>
                  <Anchor
                    component="button"
                    type="button"
                    fz="xs"
                    fw={600}
                    c="var(--jp-text)"
                    className={classes.presetAction}
                    onClick={async () => {
                      // Load the course preset saved in the legacy BroadSheet_Courses table
                      try {
                        const params = new URLSearchParams({
                          session: config.sessionId, semester: config.semester || '',
                          level: config.level, department: config.deptId,
                        });
                        const res = await authFetch(`${API}/api/reports/broadsheet-configs?${params.toString()}`);
                        if (!res.ok) {
                          setError(`Load saved preset failed (HTTP ${res.status}).`);
                          return;
                        }
                        const cfgs = await res.json();
                        if (Array.isArray(cfgs) && cfgs.length) {
                          const codes = cfgs[0].courses || [];
                          const ids = courses.filter(c => codes.includes(c.code)).map(c => c.id);
                          setSelectedCourses(ids);
                          setError(ids.length ? null : 'Preset found but none of its courses match the registered list.');
                        } else {
                          setError('No saved course list for this dept / session / semester / level.');
                        }
                      } catch { setError('Network error while loading the saved preset.'); }
                    }}
                  >
                    <ListChecks size={14} /> Load saved preset
                  </Anchor>
                  <Anchor component="button" type="button" fz="xs" fw={600} c="dimmed" onClick={() => setSelectedCourses([])}>
                    Clear
                  </Anchor>
                </div>
              </div>
              <div className={classes.courseGrid}>
                {(visibleCourses || []).map(c => {
                  const active = selectedCourses.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCourse(c.id)}
                      className={`${classes.course} ${active ? classes.courseActive : ''}`}
                    >
                      <div className={classes.courseCode}>{c.code}</div>
                      <div className={classes.courseDesc}>{c.description}</div>
                    </button>
                  );
                })}
                {(!courses || courses.length === 0) && (
                  <div className={classes.emptyCourses}>
                    No courses registered for this department, session and level.
                  </div>
                )}
              </div>
              <p className={classes.courseNote}>
                {selectedCourses.length} of {courses.length} selected — the broadsheet prints one 5-column block per course.
              </p>
            </Paper>
          </Reveal>
        </div>

        {/* Right: bundle card */}
        <Reveal delay={0.14}>
          <div className={classes.bundle}>
            <div className={classes.bundleEyebrow}>The bundle</div>
            <div className={classes.bundleTitle}>Three official files</div>
            <p className={classes.bundleLead}>One download — the official report set:</p>
            <ul className={classes.fileList}>
              {[
                { icon: BookOpenText, t: 'BroadSheet', d: 'RESULTS FOR… detailed register' },
                { icon: Layers, t: 'Summary', d: 'Pass/fail + carry-over lists' },
                { icon: FileText, t: 'Cover Page', d: 'University seal cover sheet' },
              ].map((f, i) => (
                <motion.li
                  key={f.t}
                  className={classes.fileItem}
                  initial={reduce ? false : { opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: reduce ? 0 : 0.3 + i * 0.08, duration: reduce ? 0 : 0.3 }}
                >
                  <span className={classes.fileIcon}><f.icon size={15} /></span>
                  <span>
                    <span className={classes.fileName}>{f.t}</span>
                    <span className={classes.fileDesc}>{f.d}</span>
                  </span>
                </motion.li>
              ))}
            </ul>

            <Stack gap="sm">
              <Button
                variant="ghost"
                icon={Eye}
                onClick={runPreview}
                disabled={isPreviewing || isGenerating}
                className={classes.previewBtn}
                fullWidth
              >
                {isPreviewing ? 'Preparing…' : 'Preview'}
              </Button>
              <Button
                variant="primary"
                icon={isGenerating ? Loader2 : Download}
                onClick={handleDownload}
                disabled={isGenerating || isPreviewing}
                className={`${classes.generateBtn} ${isGenerating ? classes.generating : ''}`}
                fullWidth
              >
                {isGenerating ? 'Generating bundle…' : 'Generate report bundle'}
              </Button>
            </Stack>
          </div>
        </Reveal>
      </div>

      {/* Preview table */}
      <AnimatePresence>
        {previewData && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 12 }}
            transition={{ duration: reduce ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={`doc-sheet ${classes.previewSheet}`}
          >
            <div className={classes.previewHead}>
              <h3 className={classes.sectionTitleInline}>Broadsheet preview</h3>
              <div className={classes.previewMeta}>
                {previewData.students?.length || 0} students · {previewData.courses?.length || 0} courses
              </div>
            </div>
            <div className={classes.previewScroll}>
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Matric No</th>
                    <th>Name</th>
                    {(previewData.courses || []).map(c => (
                      <th key={c.id} className={classes.center}>{c.code}</th>
                    ))}
                    <th className={classes.center}>GPA</th>
                  </tr>
                </thead>
                <tbody>
                  {previewData.students?.length > 0 ? previewData.students.map((s, idx) => (
                    <tr key={idx}>
                      <td className={classes.previewMatric}>{s.matric_no}</td>
                      <td>{s.name}</td>
                      {previewData.courses.map(c => {
                        const r = s.results.find(x => x.course_code === c.code);
                        const failed = r && r.total !== 'ABS' && typeof r.total !== 'string' && r.total < 40;
                        return (
                          <td key={c.id} className={`${classes.center} ${classes.previewScore} ${failed ? classes.previewFailed : ''}`}>
                            {r ? `${r.cw}/${r.ex}/${r.total}` : '—'}
                          </td>
                        );
                      })}
                      <td className={`${classes.center} ${classes.previewGpa} ${s.gpa === '' ? classes.previewGpaEmpty : ''}`}>{s.gpa === '' ? '—' : s.gpa}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan={(previewData.courses?.length || 0) + 3}>
                      <EmptyState icon={FileSpreadsheet} title="No data for this selection"
                        hint="Try another session or level where students have registrations." />
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
