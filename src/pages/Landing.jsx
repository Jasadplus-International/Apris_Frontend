import { useEffect, useRef, useState } from 'react';
import {
  IconArrowLeft as ArrowLeft,
  IconArrowRight as ArrowRight,
  IconAnchor as Anchor,
  IconBed as Bed,
  IconBrandFacebook as Facebook,
  IconBuilding as Building,
  IconBuildingBank as BuildingBank,
  IconCheck as Check,
  IconChevronDown as ChevronDown,
  IconClipboardText as ClipboardEdit,
  IconDatabase as Database,
  IconFileSpreadsheet as FileSpreadsheet,
  IconFileText as ScrollText,
  IconLayoutGrid as LayoutGrid,
  IconMail as Mail,
  IconMapPin as MapPin,
  IconMenu2 as MenuIcon,
  IconPhone as Phone,
  IconPrinter as Printer,
  IconRefresh as RefreshCw,
  IconSchool as School,
  IconShieldCheck as ShieldCheck,
  IconShoppingCart as ShoppingCart,
  IconSparkles as Sparkles,
  IconUpload as Upload,
  IconWorld as Globe2,
  IconX as X,
} from '@tabler/icons-react';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import classes from './Landing.module.css';

const COMPANY = 'JasadPlus Services International Limited';
const SALES = 'sales@jasadplus.com';
const INFO = 'info@jasadplus.com';

const NAV = [
  { href: '#features', label: 'Platform' },
  { href: '#onboarding', label: 'Onboarding' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#company', label: 'Company' },
];

const stats = [
  { value: '2,547', label: 'students migrated in a single import' },
  { value: '172,695', label: 'course records carried across intact' },
  { value: 'A–F', label: 'official grading scale, GPA & CGPA' },
  { value: '2009', label: 'in operation — records systems since' },
];

const sectors = [
  { icon: School, label: 'Education' },
  { icon: Building, label: 'Government' },
  { icon: Anchor, label: 'Waterways' },
  { icon: BuildingBank, label: 'Banking' },
  { icon: Bed, label: 'Hospitality' },
  { icon: ShoppingCart, label: 'FMCG' },
];

const smallFeatures = [
  {
    icon: Upload,
    title: 'Database import in minutes',
    body: 'Bring in your result records from a Microsoft Access backup. Every student, course and score lands in a private staging copy you review before anything changes.',
  },
  {
    icon: Database,
    title: 'One home for every record',
    body: 'Departments, course catalogues, registrations and results live in a secure database per university — never mixed with another institution’s data.',
  },
  {
    icon: ClipboardEdit,
    title: 'Results entry that grades as you type',
    body: 'Coursework and exam scores are keyed once. Grades, grade points, GPA and CGPA calculate instantly on the official A–F scale, with every change audited.',
  },
  {
    icon: RefreshCw,
    title: 'Carry-overs tracked automatically',
    body: 'Students who re-sit a session are identified and sectioned. Carry-over lists build themselves from registration history, without a spreadsheet in sight.',
  },
  {
    icon: ShieldCheck,
    title: 'Safe by design',
    body: 'Imports are staged, verified and applied with an atomic replace. The previous database is preserved as a timestamped backup every time.',
  },
];

const steps = [
  {
    n: '01',
    icon: Upload,
    title: 'Upload your database',
    body: 'Bring in the .mdb or .accdb records file your institution already keeps and confirm its database password. Nothing on the live system changes yet.',
  },
  {
    n: '02',
    icon: Database,
    title: 'Review the staged import',
    body: 'The import builds a private staging database and shows exactly what came across — student, department, course and result counts.',
  },
  {
    n: '03',
    icon: Sparkles,
    title: 'Apply and start working',
    body: 'Save & replace swaps staging in atomically, keeping the previous database as a backup. Scores, broadsheets and transcripts are then one click away.',
  },
  {
    n: '04',
    icon: ClipboardEdit,
    title: 'Enter and verify results',
    body: 'Coursework and exam scores are keyed once. Grades, grade points, GPA and CGPA calculate as you type, and every edit stays in the audit trail.',
  },
  {
    n: '05',
    icon: Printer,
    title: 'Generate and sign off',
    body: 'Broadsheets, departmental results, cover pages, transcripts and session slips export as ready-to-sign Excel and PDF documents.',
  },
];

const plans = [
  {
    name: 'Institution',
    for: 'A single university, college or polytechnic.',
    price: 'On request',
    priceNote: 'Quoted per institution',
    features: [
      'Private database for your institution',
      'Legacy database import with staged review',
      'Broadsheets, results sheets and transcripts',
      'Session slips and carry-over lists',
      'Staff accounts with two-factor sign-in',
      'Onboarding and staff training',
    ],
    action: 'Request a quote',
    subject: 'ARPIS institution quote',
  },
  {
    name: 'Group',
    for: 'Groups with more than one campus or college.',
    price: 'Per campus',
    priceNote: 'Quoted after a records review',
    featured: true,
    features: [
      'Everything in Institution',
      'A separate database for every campus',
      'Campus-by-campus rollout plan',
      'Named support contact for the group',
      'Central onboarding for registry teams',
      'Consolidated training sessions',
      'Priority support during result season',
    ],
    action: 'Talk to us',
    subject: 'ARPIS group rollout',
  },
  {
    name: 'Government',
    for: 'State or national records programmes.',
    price: 'By agreement',
    priceNote: 'Scope and service level agreed in writing',
    features: [
      'Dedicated deployment and support',
      'Legacy migration at programme scale',
      'Onsite registry and exam-office training',
      'Documented backup and recovery',
      'Service-level agreement',
      'Security and audit review',
    ],
    action: 'Discuss a programme',
    subject: 'ARPIS programme discussion',
  },
];

const faqs = [
  {
    q: 'What can I import?',
    a: 'Legacy Microsoft Access databases (.mdb or .accdb) and workbook files. The import builds a private staging copy first, so you can review every student, course and result count before anything changes.',
  },
  {
    q: 'How are grades and GPA calculated?',
    a: 'On the official A–F scale with weighted grade points. Grades, GPA and CGPA are computed as scores are entered. The pass mark and classification follow the scale your institution already operates.',
  },
  {
    q: 'Will an import overwrite live records?',
    a: 'No. Imports are staged and verified, then applied with an atomic replace. The previous database is kept as a timestamped backup every time, so there is a known point to return to.',
  },
  {
    q: 'Is our data separate from other institutions?',
    a: 'Yes. Every institution gets its own private database. Staff accounts are scoped to that institution, and two-factor sign-in is available for staff logins.',
  },
  {
    q: 'Which official documents can we generate?',
    a: 'Departmental broadsheets, university results sheets, cover pages, student transcripts and session result slips — exported as Excel and PDF documents ready for signature.',
  },
  {
    q: 'What does onboarding involve?',
    a: 'We review your records file, run the staged import with you, apply it and train your registry and exam staff. Most of the work happens in the import review; no data is re-keyed.',
  },
];

const heroStudents = [
  { no: 1, matric: 'CSC/22/001', name: 'OBI Martina', cw: 24, ex: 52, total: 76, grade: 'A', gp: '4.0', gpa: '4.72' },
  { no: 2, matric: 'CSC/22/002', name: 'OKAFOR Daniel', cw: 21, ex: 41, total: 62, grade: 'B', gp: '3.0', gpa: '3.88' },
  { no: 3, matric: 'CSC/22/003', name: 'EZE Grace', cw: 18, ex: 34, total: 52, grade: 'C', gp: '2.0', gpa: '3.15' },
  { no: 4, matric: 'CSC/22/004', name: 'ADEYEMI Tunde', cw: 27, ex: 58, total: 85, grade: 'A', gp: '4.0', gpa: '4.66' },
  { no: 5, matric: 'CSC/22/005', name: 'CHUKWU Ada', cw: 22, ex: 46, total: 68, grade: 'B', gp: '3.0', gpa: '3.94' },
  { no: 6, matric: 'CSC/22/006', name: 'IBRAHIM Musa', cw: 25, ex: 55, total: 80, grade: 'A', gp: '4.0', gpa: '4.58' },
];

const resultsRows = [
  { no: 1, matric: 'CSC/22/001', name: 'OBI Martina', units: 21, passed: 21, outstanding: '—', cgpa: '4.72', remark: 'Pass' },
  { no: 2, matric: 'CSC/22/002', name: 'OKAFOR Daniel', units: 21, passed: 21, outstanding: '—', cgpa: '3.88', remark: 'Pass' },
  { no: 3, matric: 'CSC/22/003', name: 'EZE Grace', units: 21, passed: 18, outstanding: 'CSC 305', cgpa: '3.15', remark: 'Carry-over' },
  { no: 4, matric: 'CSC/22/004', name: 'ADEYEMI Tunde', units: 21, passed: 21, outstanding: '—', cgpa: '4.66', remark: 'Pass' },
  { no: 5, matric: 'CSC/22/005', name: 'CHUKWU Ada', units: 21, passed: 21, outstanding: '—', cgpa: '3.94', remark: 'Pass' },
];

const transcriptSessions = [
  { session: '2022/2023', units: 36, gpa: '4.52', cgpa: '4.52', status: 'Passed' },
  { session: '2023/2024', units: 39, gpa: '4.36', cgpa: '4.43', status: 'Passed' },
  { session: '2024/2025', units: 21, gpa: '4.72', cgpa: '4.41', status: 'In view' },
];

const railItems = [
  { icon: LayoutGrid, label: 'Overview' },
  { icon: School, label: 'Students' },
  { icon: Check, label: 'Results' },
  { icon: FileSpreadsheet, label: 'Broadsheets', active: true },
  { icon: ScrollText, label: 'Transcripts' },
  { icon: RefreshCw, label: 'Carry-overs' },
];

const tabs = [
  { id: 'broadsheet', label: 'Broadsheet', address: 'arpis.jasadplus.com / broadsheets' },
  { id: 'results', label: 'Results sheet', address: 'arpis.jasadplus.com / results' },
  { id: 'transcript', label: 'Transcript', address: 'arpis.jasadplus.com / transcripts' },
];

const gradeClass = {
  A: classes.gradeA,
  B: classes.gradeB,
  C: classes.gradeC,
  F: classes.gradeF,
};

function BrowserFrame({ address, note = 'Sample data', bodyClass = '', label, children }) {
  return (
    <div className={classes.productFrame} role={label ? 'img' : undefined} aria-label={label}>
      <div className={classes.frameBar} aria-hidden="true">
        <span className={classes.frameDots}><i /><i /><i /></span>
        <span className={classes.frameAddress}>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 018 0v3" />
          </svg>
          {address}
        </span>
        {note && <span className={classes.frameNote}>{note}</span>}
      </div>
      <div className={`${classes.frameBody} ${bodyClass}`} aria-hidden={label ? 'true' : undefined}>{children}</div>
    </div>
  );
}

function Wordmark() {
  return (
    <div className={classes.wordmark}>
      <span className={classes.wordmarkName}>ARPIS</span>
      <span className={classes.wordmarkSub}>Results platform</span>
    </div>
  );
}

function StatList() {
  return (
    <dl className={classes.stats}>
      {stats.map((s) => (
        <div key={s.label}>
          <dt className={classes.statLabel}>{s.label}</dt>
          <dd className={classes.statValue}>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function HeroApp() {
  return (
    <div className={classes.app}>
      <aside className={classes.rail}>
        <div className={classes.railBrand}>ARPIS</div>
        <div className={classes.railLabel}>Registry</div>
        {railItems.map((item) => (
          <div key={item.label} className={`${classes.railLink} ${item.active ? classes.railActive : ''}`}>
            <item.icon size={10} stroke={2} aria-hidden="true" />
            {item.label}
          </div>
        ))}
        <div className={classes.railFoot}>
          <small>Session</small>
          <span className={classes.railSession}>2024/2025 · First</span>
          <div className={classes.railUser}><span className={classes.railAvatar}>RA</span> Registry admin</div>
        </div>
      </aside>

      <div className={classes.appMain}>
        <div className={classes.appTop}>
          <div>
            <h3 className={classes.appTitle}>Departmental broadsheet</h3>
            <p className={classes.appSub}>Computer Science · 300 Level · First semester</p>
          </div>
          <div className={classes.appTools} aria-hidden="true">
            <span className={classes.miniSelect}>First semester <ChevronDown size={7} stroke={2.4} /></span>
            <span className={classes.miniButton}>
              <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5" /><path d="M4 21h16" /></svg>
              Generate
            </span>
          </div>
        </div>

        <div className={classes.paper}>
          <div className={classes.paperHead}>
            <div>
              <div className={classes.paperKicker}>Federal University of Technology · Registry</div>
              <h4 className={classes.paperTitle}>Departmental broadsheet</h4>
              <p className={classes.paperMeta}>Computer Science · 300 Level · 2024/2025 first semester</p>
            </div>
            <div className={classes.paperHeadRight}>
              <span className={classes.verified}><Check size={7} stroke={3} /> Verified</span>
              <span className={classes.paperDate}>12:04 · registry copy</span>
            </div>
          </div>

          <div className={classes.sheetScroll}>
            <table className={classes.sheet}>
              <thead>
                <tr>
                  <th className={classes.num}>S/N</th>
                  <th>Matric no.</th>
                  <th>Name</th>
                  <th className={`${classes.num} ${classes.colCw}`}>CW</th>
                  <th className={`${classes.num} ${classes.colEx}`}>EX</th>
                  <th className={classes.num}>Total</th>
                  <th className={classes.num}>Grade</th>
                  <th className={`${classes.num} ${classes.colGp}`}>GP</th>
                  <th className={classes.num}>GPA</th>
                </tr>
              </thead>
              <tbody>
                {heroStudents.map((s) => (
                  <tr key={s.matric}>
                    <td className={classes.num}>{s.no}</td>
                    <td className={classes.matric}>{s.matric}</td>
                    <td className={classes.name}>{s.name}</td>
                    <td className={`${classes.num} ${classes.colCw}`}>{s.cw}</td>
                    <td className={`${classes.num} ${classes.colEx}`}>{s.ex}</td>
                    <td className={`${classes.num} ${classes.total}`}>{s.total}</td>
                    <td className={classes.num}><span className={`${classes.grade} ${gradeClass[s.grade]}`}>{s.grade}</span></td>
                    <td className={`${classes.num} ${classes.colGp}`}>{s.gp}</td>
                    <td className={classes.num}>{s.gpa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={classes.paperFoot}>
            <span>Computed on the official A–F scale · pass mark 40</span>
            <span><strong>CSC 301</strong> · 3 units</span>
          </div>
        </div>

        <div className={classes.appSummary}>
          <div className={classes.sum}><span>GPA</span><strong>4.72</strong></div>
          <div className={classes.sum}><span>CGPA</span><strong>4.41</strong></div>
          <div className={classes.sum}><span>Class</span><strong>2:1</strong></div>
          <span className={classes.flag}>
            <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L14.7 3.9a2 2 0 00-3.4 0z" /></svg>
            3 carry-overs flagged
          </span>
        </div>

        <div className={classes.recent}>
          <div className={classes.recentHead}><span>Recent exports</span><span>View all</span></div>
          <div className={classes.recentRow}>
            <span className={classes.recentFile}><ScrollText size={8} stroke={2} /> Departmental broadsheet · <strong>CSC 300</strong></span>
            <span className={classes.tag}>XLSX</span>
          </div>
          <div className={classes.recentRow}>
            <span className={classes.recentFile}><ScrollText size={8} stroke={2} /> University results sheet · <strong>CSC 300</strong></span>
            <span className={classes.tag}>PDF</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function BroadsheetOutput() {
  return (
    <div className={classes.featureApp}>
      <div className={classes.featureToolbar}>
        <div>
          <span className={classes.featureKicker}>Registry console</span>
          <h4 className={classes.featureDocTitle}>Departmental broadsheet</h4>
          <p className={classes.featureDocMeta}>Computer Science · 300 Level · 2024/2025 first semester</p>
        </div>
        <span className={classes.miniButton}>Generate</span>
      </div>
      <div className={classes.paper}>
        <div className={classes.paperHead}>
          <div>
            <div className={classes.paperKicker}>Federal University of Technology · Registry</div>
            <h5 className={classes.paperTitle}>Departmental broadsheet</h5>
            <p className={classes.paperMeta}>Merged course headers · CW / EX / Total / GP columns</p>
          </div>
          <span className={classes.verified}><Check size={7} stroke={3} /> Verified</span>
        </div>
        <div className={classes.sheetScroll}>
          <table className={classes.sheet}>
            <thead>
              <tr>
                <th className={classes.num}>S/N</th>
                <th>Matric no.</th>
                <th>Name</th>
                <th className={`${classes.num} ${classes.colCw}`}>CW</th>
                <th className={`${classes.num} ${classes.colEx}`}>EX</th>
                <th className={classes.num}>Total</th>
                <th className={classes.num}>Grade</th>
                <th className={classes.num}>GPA</th>
              </tr>
            </thead>
            <tbody>
              {heroStudents.slice(0, 5).map((s) => (
                <tr key={s.matric}>
                  <td className={classes.num}>{s.no}</td>
                  <td className={classes.matric}>{s.matric}</td>
                  <td className={classes.name}>{s.name}</td>
                  <td className={`${classes.num} ${classes.colCw}`}>{s.cw}</td>
                  <td className={`${classes.num} ${classes.colEx}`}>{s.ex}</td>
                  <td className={`${classes.num} ${classes.total}`}>{s.total}</td>
                  <td className={classes.num}><span className={`${classes.grade} ${gradeClass[s.grade]}`}>{s.grade}</span></td>
                  <td className={classes.num}>{s.gpa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={classes.paperFoot}><span>A–F scale · pass mark 40</span><span><strong>GPA 4.72</strong> · CGPA next</span></div>
      </div>
    </div>
  );
}

function ResultsOutput() {
  return (
    <div className={classes.featureApp}>
      <div className={classes.featureToolbar}>
        <div>
          <span className={classes.featureKicker}>Senate copy</span>
          <h4 className={classes.featureDocTitle}>University results sheet</h4>
          <p className={classes.featureDocMeta}>Computer Science · 300 Level · 2024/2025</p>
        </div>
        <span className={classes.miniButton}>Generate</span>
      </div>
      <div className={classes.paper}>
        <div className={classes.paperHead}>
          <div>
            <div className={classes.paperKicker}>Federal University of Technology · Senate</div>
            <h5 className={classes.paperTitle}>Departmental results sheet</h5>
            <p className={classes.paperMeta}>Credit units earned and passed · outstanding units · class of pass</p>
          </div>
          <span className={classes.verified}><Check size={7} stroke={3} /> Verified</span>
        </div>
        <div className={classes.sheetScroll}>
          <table className={classes.sheet}>
            <thead>
              <tr>
                <th className={classes.num}>S/N</th>
                <th>Matric no.</th>
                <th>Name</th>
                <th className={`${classes.num} ${classes.colUnits}`}>Units</th>
                <th className={`${classes.num} ${classes.colPassed}`}>Passed</th>
                <th>Outstanding</th>
                <th className={classes.num}>CGPA</th>
                <th>Remark</th>
              </tr>
            </thead>
            <tbody>
              {resultsRows.map((s) => (
                <tr key={s.matric}>
                  <td className={classes.num}>{s.no}</td>
                  <td className={classes.matric}>{s.matric}</td>
                  <td className={classes.name}>{s.name}</td>
                  <td className={`${classes.num} ${classes.colUnits}`}>{s.units}</td>
                  <td className={`${classes.num} ${classes.colPassed}`}>{s.passed}</td>
                  <td className={s.outstanding === '—' ? classes.mutedCell : classes.outstandingCell}>{s.outstanding}</td>
                  <td className={classes.num}>{s.cgpa}</td>
                  <td><span className={`${classes.remark} ${s.remark === 'Pass' ? classes.remarkPass : classes.remarkRisk}`}>{s.remark}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={classes.paperFoot}><span>Credit units earned and passed · cumulative GPA</span><span><strong>2:1</strong> · class of pass</span></div>
      </div>
      <div className={classes.miniSummary}>
        <span>Students <strong>128</strong></span>
        <span>Pass rate <strong>94%</strong></span>
        <span>Outstanding <strong>3</strong></span>
        <span className={classes.miniSummaryNote}>Ready for senate</span>
      </div>
    </div>
  );
}

function TranscriptOutput() {
  return (
    <div className={classes.featureApp}>
      <div className={classes.featureToolbar}>
        <div>
          <span className={classes.featureKicker}>Student records</span>
          <h4 className={classes.featureDocTitle}>Academic transcript</h4>
          <p className={classes.featureDocMeta}>OBI Martina · CSC/22/001 · Computer Science</p>
        </div>
        <span className={classes.miniButton}>Print</span>
      </div>
      <div className={`${classes.paper} ${classes.transcriptDoc}`}>
        <div className={classes.transcriptHead}>
          <div>
            <div className={classes.paperKicker}>Federal University of Technology</div>
            <h5 className={classes.transcriptTitle}>Academic transcript</h5>
            <p className={classes.transcriptStudent}>OBI Martina · CSC/22/001 · Computer Science</p>
          </div>
          <span className={classes.verified}><Check size={7} stroke={3} /> Official</span>
        </div>
        <div className={classes.sheetScroll}>
          <table className={classes.sheet}>
            <thead>
              <tr>
                <th>Session</th>
                <th className={`${classes.num} ${classes.colUnits}`}>Units</th>
                <th className={classes.num}>GPA</th>
                <th className={classes.num}>CGPA</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {transcriptSessions.map((s) => (
                <tr key={s.session}>
                  <td className={classes.name}>{s.session}</td>
                  <td className={`${classes.num} ${classes.colUnits}`}>{s.units}</td>
                  <td className={classes.num}>{s.gpa}</td>
                  <td className={classes.num}>{s.cgpa}</td>
                  <td><span className={`${classes.remark} ${s.status === 'Passed' ? classes.remarkPass : classes.remarkRisk}`}>{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={classes.transcriptFoot}>
          <span>Cumulative credit units <strong>96</strong></span>
          <span>CGPA <strong>4.41</strong></span>
          <span>Class <strong>Second Class Upper</strong></span>
        </div>
      </div>
    </div>
  );
}

function OutputPanel({ tab }) {
  if (tab === 1) return <ResultsOutput />;
  if (tab === 2) return <TranscriptOutput />;
  return <BroadsheetOutput />;
}

export default function Landing({ onEnter, onOpenDoc, onBack }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [openFaq, setOpenFaq] = useState(() => new Set([0]));
  const menuButtonRef = useRef(null);
  const mobileNavRef = useRef(null);
  const tabRefs = useRef([]);

  useEffect(() => {
    document.body.classList.add('arpis-landing');
    return () => document.body.classList.remove('arpis-landing');
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const first = mobileNavRef.current?.querySelector('a, button');
    first?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const onTabKeyDown = (event, index) => {
    let next = null;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const toggleFaq = (index) => {
    setOpenFaq((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const mailto = (subject) => `mailto:${SALES}?subject=${encodeURIComponent(`ARPIS — ${subject}`)}`;

  return (
    <div className={classes.page}>
      <a className={classes.skip} href="#main">Skip to content</a>

      <header className={classes.header}>
        <div className={`${classes.wrap} ${classes.headerInner}`}>
          <div className={classes.headerLeft}>
            {onBack && (
              <button type="button" onClick={onBack} className={classes.hubBack}>
                <ArrowLeft size={13} stroke={1.9} aria-hidden="true" />
                <span>JasadPlus</span>
              </button>
            )}
            <span className={classes.headerDivider} aria-hidden="true" />
            <Wordmark />
          </div>

          <nav className={classes.nav} aria-label="Primary">
            {NAV.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
          </nav>

          <div className={classes.headerActions}>
            <button type="button" onClick={onEnter} className={classes.signIn}>Sign in</button>
            <button type="button" onClick={onEnter} className={`${classes.btn} ${classes.btnPrimary} ${classes.btnSm}`}>
              Get started <ArrowRight size={13} stroke={2} aria-hidden="true" />
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className={classes.menuButton}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? 'Close' : 'Menu'}
              {menuOpen ? <X size={15} stroke={1.8} aria-hidden="true" /> : <MenuIcon size={15} stroke={1.8} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div id="mobile-nav" ref={mobileNavRef} className={classes.mobileNav} hidden={!menuOpen}>
          <div className={classes.wrap}>
            {NAV.map((item) => (
              <a key={item.href} href={item.href} onClick={closeMenu}>{item.label}</a>
            ))}
            <a href="#faq" onClick={closeMenu}>FAQ</a>
            <div className={classes.mobileActions}>
              <button type="button" onClick={() => { closeMenu(); onEnter(); }} className={`${classes.btn} ${classes.btnSecondary}`}>Sign in</button>
              <button type="button" onClick={() => { closeMenu(); onEnter(); }} className={`${classes.btn} ${classes.btnPrimary}`}>
                Get started <ArrowRight size={14} stroke={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main">
        <section className={classes.hero} aria-labelledby="hero-title">
          <div className={`${classes.wrap} ${classes.heroGrid}`}>
            <div className={classes.heroCopy}>
              <p className={classes.eyebrow}>ARPIS by JasadPlus · Results &amp; records</p>
              <h1 id="hero-title" className={classes.heroTitle}>
                <span className={classes.h1Line}>Your institution&rsquo;s </span>
                <span className={classes.h1Line}>results, </span>
                <span className={classes.h1Serif}>from registry desk </span>
                <span className={classes.h1Serif}>to official sheet.</span>
              </h1>
              <p className={classes.lede}>
                ARPIS is JasadPlus&rsquo;s results platform for universities, colleges of education and
                polytechnics. Enrol students, register courses and enter scores once — then generate
                broadsheets, departmental results sheets, transcripts and session slips, computed and
                formatted for the registry.
              </p>
              <div className={classes.heroActions}>
                <button type="button" onClick={onEnter} className={`${classes.btn} ${classes.btnPrimary}`}>
                  Sign in to your institution <ArrowRight size={16} stroke={2} aria-hidden="true" />
                </button>
                <a href="#features" className={`${classes.btn} ${classes.btnSecondary}`}>
                  Explore the platform <ChevronDown size={15} stroke={2} aria-hidden="true" />
                </a>
              </div>
              <p className={classes.trust}>
                <ShieldCheck size={15} stroke={1.7} aria-hidden="true" />
                <span><strong>ValuePlus services guaranteed</strong></span>
                <span className={classes.dot} aria-hidden="true">·</span>
                <span>One private database per institution</span>
              </p>
              <StatList />
            </div>

            <div className={classes.heroVisual}>
              <BrowserFrame
                address="arpis.jasadplus.com / broadsheets"
                label="ARPIS departmental broadsheet screen showing six students, coursework and exam scores, grades and GPA totals, with a verified stamp and grading summary."
              >
                <HeroApp />
              </BrowserFrame>
            </div>
          </div>
        </section>

        <section className={classes.logoCloud} id="sectors" aria-labelledby="sectors-title">
          <div className={classes.wrap}>
            <p className={classes.logoCaption} id="sectors-title">Systems and records work delivered across</p>
            <ul className={classes.logoRow}>
              {sectors.map((sector) => (
                <li key={sector.label} className={classes.logoMark}>
                  <sector.icon size={18} stroke={1.7} aria-hidden="true" />
                  <span>{sector.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={classes.features} id="features" aria-labelledby="features-title">
          <div className={classes.wrap}>
            <div className={classes.sectionHead}>
              <p className={classes.eyebrow}>02 — The platform</p>
              <h2 id="features-title" className={classes.sectionTitle}>
                One platform, <span className={classes.muted}>every official output.</span>
              </h2>
              <p className={classes.sectionLede}>
                Every sheet is calculated from the same records. Import once, enter scores once, and
                generate the documents your registry signs.
              </p>
            </div>

            <article className={classes.featureShowcase}>
              <div className={classes.featureCopy}>
                <span className={classes.featureIcon}><FileSpreadsheet size={20} stroke={1.8} aria-hidden="true" /></span>
                <h3 className={classes.featureTitle}>The exact sheet your registry expects</h3>
                <p className={classes.featureBody}>
                  Generate the departmental broadsheet — merged course headers, CW/EX/Total/GP columns,
                  semester status and GPA/CGPA summaries — then the university results sheet for senate,
                  student by student. Transcripts and session slips come from the same records, with no
                  re-entry and no reconciliation.
                </p>
                <a href="#onboarding" className={classes.textLink}>
                  See how generation works <ArrowRight size={14} stroke={2} aria-hidden="true" />
                </a>
              </div>

              <div className={classes.featureDemo}>
                <div className={classes.tabList} role="tablist" aria-label="Official outputs">
                  {tabs.map((item, index) => (
                    <button
                      key={item.id}
                      ref={(node) => { tabRefs.current[index] = node; }}
                      id={`output-tab-${item.id}`}
                      type="button"
                      role="tab"
                      aria-selected={tab === index}
                      aria-controls={`output-panel-${item.id}`}
                      tabIndex={tab === index ? 0 : -1}
                      className={`${classes.tab} ${tab === index ? classes.tabActive : ''}`}
                      onClick={() => setTab(index)}
                      onKeyDown={(event) => onTabKeyDown(event, index)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {tabs.map((item, index) => (
                  <div
                    key={item.id}
                    id={`output-panel-${item.id}`}
                    role="tabpanel"
                    aria-labelledby={`output-tab-${item.id}`}
                    hidden={tab !== index}
                    className={classes.tabPanel}
                  >
                    <BrowserFrame
                      address={item.address}
                      bodyClass={classes.featureFrameBody}
                      label={`${item.label} preview`}
                    >
                      <div className={classes.panelInner} aria-hidden="true">
                        <OutputPanel tab={index} />
                      </div>
                    </BrowserFrame>
                  </div>
                ))}
              </div>
            </article>

            <div className={classes.smallGrid}>
              {smallFeatures.map((feature) => (
                <article key={feature.title} className={classes.smallCard}>
                  <span className={classes.smallIcon}><feature.icon size={18} stroke={1.8} aria-hidden="true" /></span>
                  <h3 className={classes.smallTitle}>{feature.title}</h3>
                  <p className={classes.smallBody}>{feature.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={classes.process} id="onboarding" aria-labelledby="process-title">
          <div className={classes.wrap}>
            <div className={classes.sectionHead}>
              <p className={classes.eyebrow}>03 — Onboarding</p>
              <h2 id="process-title" className={classes.sectionTitle}>
                From records file <span className={classes.muted}>to signed sheet in five steps.</span>
              </h2>
              <p className={classes.sectionLede}>
                No re-entry and no consultants on site. The import is staged: you see exactly what was
                read from your file and confirm before anything goes live.
              </p>
            </div>

            <ol className={classes.stepGrid}>
              {steps.map((step) => (
                <li key={step.n} className={classes.step}>
                  <div className={classes.stepTop}>
                    <span className={classes.stepNumber}>{step.n}</span>
                    <span className={classes.stepIcon}><step.icon size={17} stroke={1.8} aria-hidden="true" /></span>
                  </div>
                  <h3 className={classes.stepTitle}>{step.title}</h3>
                  <p className={classes.stepBody}>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={classes.testimonial} aria-labelledby="standard-title">
          <div className={classes.wrap}>
            <div className={classes.quoteBlock}>
              <p className={classes.eyebrow}>04 — The standard</p>
              <blockquote className={classes.quote}>
                <p id="standard-title">
                  Every result is computed once, checked against the official scale, and ready for the
                  signature. No re-entry. No reconciliation.
                </p>
              </blockquote>
              <div className={classes.quoteFoot}>
                <div className={classes.avatars} aria-hidden="true">
                  <span>RG</span><span>EX</span><span>FC</span>
                </div>
                <div className={classes.quoteAttribution}>
                  <strong>The JasadPlus records standard</strong>
                  <span>Registry · Exam office · Faculty</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={classes.pricing} id="pricing" aria-labelledby="pricing-title">
          <div className={classes.wrap}>
            <div className={`${classes.sectionHead} ${classes.centered}`}>
              <p className={classes.eyebrow}>05 — Plans</p>
              <h2 id="pricing-title" className={classes.sectionTitle}>
                Built for one registry <span className={classes.muted}>or a whole system.</span>
              </h2>
              <p className={classes.sectionLede}>
                Deployment is quoted per institution, so the scope matches your records, campuses and
                support needs. Every plan starts with a staged import review.
              </p>
            </div>

            <div className={classes.planGrid}>
              {plans.map((plan) => (
                <article key={plan.name} className={`${classes.plan} ${plan.featured ? classes.planFeatured : ''}`}>
                  {plan.featured && <span className={classes.planFlag}>Recommended</span>}
                  <h3 className={classes.planName}>{plan.name}</h3>
                  <p className={classes.planFor}>{plan.for}</p>
                  <div className={classes.planPrice}>{plan.price}</div>
                  <p className={classes.planPriceNote}>{plan.priceNote}</p>
                  <ul className={classes.planFeatures}>
                    {plan.features.map((feature) => (
                      <li key={feature}><Check size={14} stroke={2.2} aria-hidden="true" /> {feature}</li>
                    ))}
                  </ul>
                  <a
                    href={mailto(plan.subject)}
                    className={`${classes.btn} ${plan.featured ? classes.btnPrimary : classes.btnSecondary} ${classes.planAction}`}
                  >
                    {plan.action} <ArrowRight size={14} stroke={2} aria-hidden="true" />
                  </a>
                </article>
              ))}
            </div>
            <p className={classes.planNote}>
              Every deployment includes the staged import, timestamped backups and staff training.
              Prices are confirmed after we review your records file.
            </p>
          </div>
        </section>

        <section className={classes.faq} id="faq" aria-labelledby="faq-title">
          <div className={`${classes.wrap} ${classes.faqGrid}`}>
            <div className={classes.faqIntro}>
              <p className={classes.eyebrow}>06 — Questions</p>
              <h2 id="faq-title" className={classes.sectionTitle}>
                The details, <span className={classes.muted}>before you commit.</span>
              </h2>
              <p className={classes.sectionLede}>
                If your question is about records, grading or deployment, the answer is probably here.
                If not, write to the registry team.
              </p>
              <a href={`mailto:${INFO}?subject=${encodeURIComponent('ARPIS — a question')}`} className={classes.textLink}>
                Ask a question <ArrowRight size={14} stroke={2} aria-hidden="true" />
              </a>
            </div>

            <div className={classes.faqList}>
              {faqs.map((item, index) => {
                const open = openFaq.has(index);
                return (
                  <div key={item.q} className={`${classes.faqItem} ${open ? classes.faqItemOpen : ''}`}>
                    <h3 className={classes.faqQuestion}>
                      <button
                        id={`faq-question-${index}`}
                        type="button"
                        className={classes.faqButton}
                        aria-expanded={open}
                        aria-controls={`faq-answer-${index}`}
                        onClick={() => toggleFaq(index)}
                      >
                        <span>{item.q}</span>
                        <span className={classes.faqPlus} aria-hidden="true">+</span>
                      </button>
                    </h3>
                    <div
                      id={`faq-answer-${index}`}
                      className={classes.faqAnswer}
                      role="region"
                      aria-labelledby={`faq-question-${index}`}
                      aria-hidden={!open}
                    >
                      <div className={classes.faqAnswerInner}><p>{item.a}</p></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className={classes.closing} aria-labelledby="closing-title">
          <div className={`${classes.wrap} ${classes.closingInner}`}>
            <h2 id="closing-title" className={classes.closingTitle}>
              Your results, accurate to the last unit — every session.
            </h2>
            <div className={classes.closingActions}>
              <button type="button" onClick={onEnter} className={`${classes.btn} ${classes.btnPrimary}`}>
                Sign in <ArrowRight size={15} stroke={2} aria-hidden="true" />
              </button>
              <a href={mailto('a conversation')} className={`${classes.btn} ${classes.btnInverseGhost}`}>
                Talk to us <ArrowRight size={15} stroke={2} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className={classes.footer} id="company">
        <div className={classes.wrap}>
          <div className={classes.footerTop}>
            <div className={classes.footerBrand}>
              <img src={jpLogoWhite} alt={COMPANY} className={classes.footerLogo} />
              <p className={classes.footerCompany}>{COMPANY} — IT Solutions · RC 902237</p>
              <address className={classes.footerAddress} id="contact">
                <span><MapPin size={14} stroke={1.8} aria-hidden="true" /> 9 Ajasa Street, behind Tafawa Balewa Square Complex, Onikan, Lagos Island, Lagos, Nigeria</span>
                <a href="tel:+2348035300989"><Phone size={14} stroke={1.8} aria-hidden="true" /> +44 7810558239 · +234 803 530 0989</a>
                <a href={`mailto:${INFO}`}><Mail size={14} stroke={1.8} aria-hidden="true" /> {INFO} · {SALES}</a>
              </address>
              <div className={classes.socials}>
                <a href="https://www.facebook.com/JasadPlus/" target="_blank" rel="noreferrer" aria-label="JasadPlus on Facebook" className={classes.socialLink}>
                  <Facebook size={16} stroke={1.7} aria-hidden="true" />
                </a>
                <a href={`mailto:${INFO}`} aria-label="Email JasadPlus" className={classes.socialLink}>
                  <Mail size={16} stroke={1.7} aria-hidden="true" />
                </a>
                <a href="https://jasadplus.com" target="_blank" rel="noreferrer" aria-label="JasadPlus website" className={classes.socialLink}>
                  <Globe2 size={16} stroke={1.7} aria-hidden="true" />
                </a>
              </div>
            </div>

            <nav className={classes.footerCols} aria-label="Footer">
              <div>
                <h3>Platform</h3>
                <a href="#features">Platform overview</a>
                <a href="#onboarding">Onboarding</a>
                <a href="#pricing">Pricing</a>
                <a href="#faq">FAQ</a>
              </div>
              <div>
                <h3>Company</h3>
                <a href="#company">Who we are</a>
                <a href="#delivered">Delivered work</a>
                <a href="#sectors">Sectors</a>
                <a href="#contact">Contact</a>
              </div>
              <div>
                <h3>Resources</h3>
                <button type="button" onClick={onEnter}>Sign in</button>
                <button type="button" onClick={() => onOpenDoc?.('privacy')}>Privacy Policy</button>
                <button type="button" onClick={() => onOpenDoc?.('terms')}>Terms of Service</button>
                <a href={`mailto:${INFO}?subject=${encodeURIComponent('ARPIS — support')}`}>Support</a>
              </div>
            </nav>
          </div>

          <div className={classes.footerDelivered} id="delivered">
            <h3>Delivered work</h3>
            <p>ARPIS for colleges of education · integrated student portals · the NIWA national boat-riders licensing platform. Records systems for Nigerian institutions since 2009.</p>
          </div>

          <div className={classes.footerBottom}>
            <p>© {new Date().getFullYear()} {COMPANY}. All rights reserved.</p>
            <p className={classes.footerNote}>Screens use illustrative data. Results are processed in a private database per institution.</p>
            <div className={classes.footerLegal}>
              <button type="button" onClick={() => onOpenDoc?.('privacy')}>Privacy</button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => onOpenDoc?.('terms')}>Terms</button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
