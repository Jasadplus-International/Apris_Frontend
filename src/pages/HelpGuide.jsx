import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  IconLifebuoy as LifeBuoy, IconUpload as Upload, IconClipboardText as ClipboardEdit,
  IconFileSpreadsheet as FileSpreadsheet, IconUsers as Users,
  IconShieldCheck as ShieldCheck, IconDatabase as Database, IconChevronDown as ChevronDown,
  IconChevronUp as ChevronUp, IconBuilding as Building2,
} from '@tabler/icons-react';
import classes from './HelpGuide.module.css';

const SECTIONS = [
  {
    title: 'Getting oriented',
    icon: Building2,
    body: [{
      h: 'The two names, and who is who',
      p: 'ARPIS is the product — the results processing platform you are using right now. JasadPlus Services International Limited is the company that builds and operates it. Both names appear throughout the app: ARPIS on every working screen, JasadPlus under it ("ARPIS is a product of JasadPlus Services International").',
    }],
  },
  {
    title: 'Bringing your records in',
    icon: Upload,
    body: [{
      h: 'Institution → Import records',
      p: 'Download the ARPIS Import Workbook (branded Excel file, one sheet per table). Fill DEPARTMENTS, SESSIONS, STUDENTS, COURSES and REGISTRATIONS first, then RESULTS (marks only — grades are computed for you). Upload it; the platform builds a private staging copy and shows you exactly what came across. "Save & replace" goes live and keeps a timestamped backup of the previous database — "Discard" drops the staging copy harmlessly.',
      next: 'Legacy .mdb files from the old ARPIS desktop software are also accepted where the Access ODBC driver is installed.',
    }],
  },
  {
    title: 'Running a session',
    icon: ClipboardEdit,
    body: [
      { h: 'Registration', p: 'Register a whole level for a session in bulk. Courses already passed with a score of 40+ are blocked automatically from re-registration.' },
      { h: 'Result Entry', p: 'Pick a session and course, type coursework (max 30) and exam (max 70). Totals and grades compute as you type; marks under 40 raise a carry-over automatically. Every change is recorded in the Change history panel — who changed what, and when.' },
      { h: 'Carry-overs', p: 'The Carry-overs page tracks failed courses and re-sits across sessions without any spreadsheet work.' },
    ],
  },
  {
    title: 'Official paperwork',
    icon: FileSpreadsheet,
    body: [
      { h: 'BroadSheet Manager', p: 'Pick a department, session, level and courses, then generate the three-file official bundle: departmental broadsheet, cover page and summary sheet. Downloaded as Excel, formatted for the registry.' },
      { h: 'Transcripts', p: 'Search a matric number for the full official transcript across every session, per-session result slips, and print-ready PDF versions of both (the PDF buttons on the page).' },
    ],
  },
  {
    title: 'People and access',
    icon: Users,
    body: [
      { h: 'User accounts', p: 'Admins and Developers create staff accounts with four roles: Admin, Developer, Lecturer, Standard. Reset passwords, change roles, deactivate leavers (the last active Admin of an institution can never be demoted or locked out).' },
      { h: 'Your two-factor sign-in', p: 'On the User accounts page, find the "Two-factor sign-in" security card: click Enable, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) and enter one code to switch it on. Sign-in then asks for a 6-digit code after your password. Disabling asks for a current code to confirm.' },
    ],
  },
  {
    title: 'Safety net',
    icon: ShieldCheck,
    body: [{
      h: 'Backups & institution control',
      p: 'Nightly backups run automatically for every institution (14 dumps kept each), on top of the backup taken at every record replacement. Institution pages show both lists and a "Back up now" button. Administrators of an institution may also run a backup on demand.',
    }],
  },
];

export default function HelpGuide({ onDone }) {
  const [open, setOpen] = useState(0);
  const reduce = useReducedMotion();

  const toggle = (i) => setOpen(open === i ? -1 : i);

  return (
    <div>
      <div className={classes.hero}>
        <div className={classes.heroRow}>
          <div className={classes.brandMark}>
            <LifeBuoy size={19} stroke={2} />
          </div>
          <div className={classes.heroText}>
            <h1 className={classes.heroTitle}>Help guide</h1>
            <p className={classes.heroSub}>
              ARPIS — a product of JasadPlus Services International · how to run every part of the platform
            </p>
          </div>
          {onDone && (
            <button
              type="button"
              onClick={onDone}
              className={classes.heroBtn}
            >
              Go to dashboard
            </button>
          )}
        </div>
      </div>

      <div className={classes.sectionList}>
        {SECTIONS.map((section, i) => (
          <motion.div
            key={section.title}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : i * 0.05 }}
            className={classes.section}
          >
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-expanded={open === i}
              className={classes.sectionBtn}
            >
              <span className={classes.sectionLabel}>
                <span className={classes.sectionIcon}>
                  <section.icon size={17} stroke={2} />
                </span>
                <span className={classes.sectionTitle}>{section.title}</span>
              </span>
              {open === i
                ? <ChevronUp size={15} className={classes.chevron} />
                : <ChevronDown size={15} className={classes.chevron} />}
            </button>
            {open === i && (
              <div className={classes.sectionBody}>
                {section.body.map((entry) => (
                  <div key={entry.h}>
                    <h3 className={classes.entryH}>{entry.h}</h3>
                    <p className={classes.entryP}>{entry.p}</p>
                    {entry.next && (
                      <p className={classes.entryNext}>
                        <Database size={13} className={classes.nextIcon} /> {entry.next}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ))}
      </div>

      <div className={classes.contact}>
        <p>
          <b className={classes.contactStrong}>Still stuck?</b> Contact the platform team —
          JasadPlus Services International Limited (RC 902237), 9 Ajasa Street, Onikan, Lagos Island ·
          +44 7810558239 · +234 803 530 0989 · info@jasadplus.com. <i>ValuePlus Services Guaranteed.</i>
        </p>
      </div>
    </div>
  );
}
