import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Alert, Paper, SimpleGrid, TextInput,
} from '@mantine/core';
import {
  IconDatabase as Database, IconUpload as Upload, IconCircleCheck as CheckCircle2,
  IconAlertTriangle as AlertTriangle, IconLoader2 as Loader2,
  IconServer as HardDriveDownload, IconShieldCheck as ShieldCheck, IconTrash as Trash2,
} from '@tabler/icons-react';
import { PageHeader, Button, Reveal, EmptyState } from '../components/ui';
import { API, APIReady, authFetch } from '../lib/api';
import { useInstitution, refreshInstitution, onInstitutionChanged } from '../lib/useInstitution';
import classes from './InstitutionSetup.module.css';

const STEPS = ['password', 'database', 'sessions', 'departments', 'students', 'courses', 'registrations', 'carryovers', 'users', 'caches', 'done'];
const STEP_LABELS = {
  password: 'Verify access / read file',
  database: 'Create & bootstrap staging copy',
  sessions: 'Academic sessions',
  departments: 'Departments',
  students: 'Students & profiles',
  courses: 'Course catalogue',
  registrations: 'Registrations & results',
  carryovers: 'Carry-overs',
  users: 'User accounts',
  caches: 'Summaries & configs',
};

const COUNT_LABELS = [
  ['students', 'Students'], ['departments', 'Departments'], ['courses', 'Courses'],
  ['sessions', 'Sessions'], ['registrations', 'Registrations'], ['results', 'Results'],
  ['carryovers', 'Carry-overs'], ['users', 'Users'],
];

export default function InstitutionSetup() {
  const inst = useInstitution();
  const reduce = useReducedMotion();

  // Registry access: import + backup management is Admin territory (backend
  // enforces role_required("Admin") on /api/database/import; this gate just
  // keeps non-admins out of the wizard). Read the same way App.jsx does.
  let role = '';
  try { role = localStorage.getItem('arpis_role') || ''; } catch { /* storage unavailable */ }
  const isRegistryAdmin = role === 'SUPERADMIN' || role === 'Admin' || role === 'Developer';

  const [stats, setStats] = useState(null);
  const [backups, setBackups] = useState([]);
  const [dumpFiles, setDumpFiles] = useState([]);
  const [backingUp, setBackingUp] = useState(false);
  const [password, setPassword] = useState('');
  const [file, setFile] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [appliedInfo, setAppliedInfo] = useState(null);
  const pollRef = useRef(null);

  const loadStats = async () => {
    try {
      const [st, bk] = await Promise.all([
        authFetch(`${API}/api/database/stats`).then(r => (r.ok ? r.json() : null)).catch(() => null),
        authFetch(`${API}/api/database/backups`).then(r => (r.ok ? r.json() : { databases: [], dumps: [] })).catch(() => ({ databases: [], dumps: [] })),
      ]);
      setStats(st);
      setBackups(Array.isArray(bk) ? bk.map(b => ({ name: b.name, size: b.size, dumpKind: 'import-swap' })) : (bk.databases || []).map(b => ({ ...b, dumpKind: 'import-swap' })));
      setDumpFiles(bk.dumps || []);
    } catch { setStats(null); }
  };

  const backupNow = async () => {
    setBackingUp(true);
    try {
      const r = await authFetch(`${API}/api/database/backup`, { method: 'POST' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || 'Backup failed');
      setDumpFiles(d.dumps || []);
    } catch (e) { setError(String(e.message || e)); }
    finally { setBackingUp(false); }
  };

  useEffect(() => {
    if (!isRegistryAdmin) return undefined; // non-admins: no stats, no subscription
    APIReady.then(() => loadStats());
    return onInstitutionChanged(loadStats);
  }, []);

  useEffect(() => {
    if (!jobId) return;
    pollRef.current = setInterval(async () => {
      try {
        const data = await (await authFetch(`${API}/api/database/import/status/${jobId}`)).json();
        setJob(data);
        if (data.state === 'ready_to_apply' || data.state === 'failed' || data.state === 'applied') {
          clearInterval(pollRef.current);
        }
      } catch { /* transient while importing */ }
    }, 1500);
    return () => clearInterval(pollRef.current);
  }, [jobId]);

  if (!isRegistryAdmin) {
    return (
      <div>
        <PageHeader
          eyebrow="Onboarding"
          title="Institution"
          subtitle="Bring in the university's records with the ARPIS Import Workbook (Excel) or a legacy .mdb database."
        />
        <EmptyState
          icon={ShieldCheck}
          title="Registry access only"
          hint="Institution import and backups are limited to administrator accounts. Ask an Admin or Developer if records need to be brought in or restored."
        />
      </div>
    );
  }

  const isWorkbook = !!file && /\.(xlsx|xlsm|xls)$/i.test(file.name || '');

  const startImport = async () => {
    setError(null); setJob(null); setJobId(null); setAppliedInfo(null);
    if (!file) { setError('Choose the records file — the Import Workbook (.xlsx) or a legacy .mdb database.'); return; }
    if (!isWorkbook && !password.trim()) { setError('Type the legacy database password first (only .mdb imports need one).'); return; }
    setStarting(true);
    try {
      const form = new FormData();
      form.append('file', file);
      if (!isWorkbook) form.append('password', password || '');
      const response = await authFetch(`${API}/api/database/import`, { method: 'POST', body: form });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Import failed to start');
      }
      const data = await response.json();
      setJobId(data.job_id);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setStarting(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const response = await authFetch(`${API}/api/database/import-template`);
      if (!response.ok) throw new Error('Could not download the template');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ARPIS_Import_Workbook.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e.message || e));
    }
  };

  const apply = async () => {
    if (!jobId) return;
    setApplying(true); setError(null);
    try {
      const response = await authFetch(`${API}/api/database/apply/${jobId}`, { method: 'POST' });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Apply failed');
      }
      const data = await response.json();
      setAppliedInfo(data);
      setJob(null); setJobId(null); setFile(null);
      await loadStats();
      refreshInstitution();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setApplying(false);
    }
  };

  const discard = async () => {
    if (!jobId) return;
    try {
      await authFetch(`${API}/api/database/discard/${jobId}`, { method: 'POST' });
    } catch { /* job may already be gone */ }
    setJob(null); setJobId(null); setFile(null);
  };

  const done = job?.state === 'ready_to_apply';
  const stepIndex = job ? STEPS.indexOf(job.step) : -1;

  return (
    <div>
      <PageHeader
        eyebrow="Onboarding"
        title="Institution"
        subtitle="Bring in the university's records with the ARPIS Import Workbook (Excel) or a legacy .mdb database. Everything is rebuilt into a private staging copy; current records stay in place until you save."
      />

      {error && (
        <Alert
          color="red"
          variant="light"
          radius="md"
          mb="md"
          icon={<span className={classes.stamp}>!</span>}
          className={classes.alertText}
        >
          {error}
        </Alert>
      )}

      <div className={classes.layout}>
        {/* Import + progress */}
        <div className={classes.mainCol}>
          <Reveal>
            <Paper withBorder radius="lg" p="lg">
              <h3 className={classes.cardTitle}>Import records</h3>
              <p className={classes.cardIntro}>
                Fill the <span className={classes.strong}>ARPIS Import Workbook</span> (Excel — one sheet
                per table) or submit the institution's legacy <span className={classes.monoInline}>.mdb</span> file.
                Everything lands in a private staging copy first — the records below stay in place until you save.
              </p>

              {appliedInfo && (
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={classes.appliedPanel}
                >
                  <ShieldCheck size={18} className={classes.appliedIcon} />
                  <div>
                    <div className={classes.appliedTitle}>Records replaced successfully</div>
                    <div className={classes.appliedMeta}>
                      {appliedInfo.registrations?.toLocaleString()} registrations · {appliedInfo.students?.toLocaleString()} students now live.
                      Previous database preserved as <span className={classes.monoSmall}>{appliedInfo.backup}</span>.
                    </div>
                  </div>
                </motion.div>
              )}

              <div className={classes.importFields}>
                <div>
                  <label className={classes.fieldLabel}>Records file — workbook (.xlsx) or legacy database (.mdb)</label>
                  <label className={classes.fileField}>
                    <Upload size={15} />
                    <span className={file ? classes.fileName : classes.filePlaceholder}>
                      {file ? file.name : 'Choose ARPIS_Import_Workbook.xlsx or a .mdb file…'}
                    </span>
                    <input type="file" accept=".xlsx,.xlsm,.xls,.mdb,.accdb" className={classes.fileInput}
                      onChange={(e) => setFile(e.target.files?.[0] || null)} />
                  </label>
                </div>
                <div className={classes.passwordWrap}>
                  <label className={classes.fieldLabel}>
                    Legacy .mdb password <span className={classes.labelHint}>(workbook imports don't need one)</span>
                  </label>
                  <TextInput
                    type="password"
                    placeholder="Only for legacy .mdb files"
                    value={password}
                    onChange={(e) => setPassword(e?.target?.value ?? e)}
                    autoComplete="off"
                    styles={{ input: { fontFamily: 'var(--jp-font-mono)', fontSize: 13 } }}
                  />
                </div>
                <div className={classes.actionRow}>
                  <Button onClick={startImport} icon={Database} disabled={starting || !!jobId}>
                    {starting ? 'Uploading…' : jobId ? 'Import running…' : 'Process records file'}
                  </Button>
                  <Button variant="ghost" onClick={downloadTemplate} icon={HardDriveDownload}>
                    Download the Import Workbook template
                  </Button>
                </div>
              </div>

              {job && (
                <div className={classes.jobBlock}>
                  <div className={classes.jobHead}>
                    {job.state === 'running' && <Loader2 size={16} className={`${classes.spin} ${classes.sealIcon}`} />}
                    {done && <CheckCircle2 size={16} className={classes.passIcon} />}
                    {job.state === 'failed' && <AlertTriangle size={16} className={classes.failIcon} />}
                    <span className={classes.jobState}>
                      {job.state === 'running' ? 'Processing into the staging copy…'
                       : done ? 'Staging copy ready — review the counts, then save to replace the records'
                       : job.state === 'applied' ? 'Applied.' : 'Import failed'}
                    </span>
                  </div>

                  <div className={classes.stepGrid}>
                    {STEPS.map((s) => {
                      const idx = STEPS.indexOf(s);
                      const isDone = done || (stepIndex > idx && job.state === 'running');
                      const isCurrent = job.state === 'running' && job.step === s;
                      const isFailed = job.state === 'failed' && job.step === s;
                      return (
                        <div
                          key={s}
                          className={`${classes.step} ${
                            isFailed ? classes.stepFailed
                            : isDone ? classes.stepDone
                            : isCurrent ? classes.stepCurrent
                            : classes.stepPending}`}
                        >
                          {isDone ? <CheckCircle2 size={13} /> : isCurrent ? <Loader2 size={13} className={classes.spin} /> : isFailed ? <AlertTriangle size={13} /> : <span className={classes.stepDash} />}
                          {STEP_LABELS[s]}
                        </div>
                      );
                    })}
                  </div>

                  <pre className={classes.jobLog}>
                    {(job.log || []).join('\n')}
                  </pre>

                  {done && job.counts && (
                    <motion.div
                      initial={reduce ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={classes.countsBlock}
                    >
                      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs" mb="md">
                        {COUNT_LABELS.map(([key, label]) => (
                          <div key={key} className={classes.countTile}>
                            <div className={classes.countValue}>
                              {typeof job.counts[key] === 'number' ? job.counts[key].toLocaleString() : '—'}
                            </div>
                            <div className={classes.countLabel}>{label}</div>
                          </div>
                        ))}
                      </SimpleGrid>
                      <p className={classes.warningLine}>
                        <AlertTriangle size={13} className={classes.brassIcon} />
                        Saving replaces the current records with these. A timestamped backup of the current database is kept automatically.
                      </p>
                      <div className={classes.actionRow}>
                        <Button onClick={apply} icon={ShieldCheck} disabled={applying}>
                          {applying ? 'Replacing…' : 'Save & replace records'}
                        </Button>
                        <Button variant="ghost" onClick={discard} icon={Trash2} disabled={applying}>Discard</Button>
                      </div>
                    </motion.div>
                  )}
                </div>
              )}
            </Paper>
          </Reveal>
        </div>

        {/* Current database card */}
        <div className={classes.sideCol}>
          <Reveal delay={0.1}>
            <div className={classes.dbCard}>
              <div className={classes.dbHead}>
                <HardDriveDownload size={17} className={classes.brassIcon} />
                <div className={classes.dbTitle}>Current database</div>
              </div>
              <p className={classes.dbSub}>
                Serving <span className={classes.dbSubStrong}>{inst.display_name || '…'}</span>
              </p>

              <SimpleGrid cols={2} spacing="xs" mb={4}>
                {(stats ? COUNT_LABELS : []).map(([key, label]) => (
                  <div key={key} className={classes.dbTile}>
                    <div className={classes.dbValue}>
                      {typeof stats?.[key] === 'number' ? stats[key].toLocaleString() : stats ? '0' : '…'}
                    </div>
                    <div className={classes.dbLabel}>{label}</div>
                  </div>
                ))}
              </SimpleGrid>
              {stats && (
                <div className={classes.dbName}>{stats.database}</div>
              )}

              <div className={classes.backupBlock}>
                <div className={classes.backupHead}>
                  <div className={classes.backupHeading}>Backups</div>
                  <button
                    type="button"
                    onClick={backupNow}
                    disabled={backingUp}
                    className={classes.backupBtn}
                  >
                    {backingUp ? <Loader2 size={12} className={classes.spin} /> : <HardDriveDownload size={12} />}
                    {backingUp ? 'Dumping…' : 'Back up now'}
                  </button>
                </div>
                {(backups.length === 0 && dumpFiles.length === 0) ? (
                  <div className={classes.backupEmpty}>
                    None yet. Nightly dumps run automatically; one is also created on every Save &amp; replace.
                  </div>
                ) : (
                  <div className={classes.backupList}>
                    {backups.map(b => (
                      <div key={b.name} className={classes.backupRow}>
                        <span className={classes.backupName}>{b.name}</span>
                        <span className={classes.backupSize}>{b.size}</span>
                      </div>
                    ))}
                    {dumpFiles.map(d => (
                      <div key={`d-${d.name}`} className={classes.backupRow}>
                        <span className={classes.backupDump}>{d.name}</span>
                        <span className={classes.backupSize}>{d.size}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className={classes.backupNote}>
                  Dumps live in Documents\ARPIS Databases\backups\{inst.code || ''} — 14 per institution are kept.
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
