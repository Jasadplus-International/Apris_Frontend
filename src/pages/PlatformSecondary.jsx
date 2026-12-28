import { useEffect } from 'react';
import {
  IconArrowLeft as ArrowLeft,
  IconArrowRight as ArrowRight,
  IconAward as Award,
  IconBrandWhatsapp as WhatsApp,
  IconCalendar as CalendarDays,
  IconCheck as Check,
  IconChevronRight as ChevronRight,
  IconClipboardText as ClipboardEdit,
  IconLock as Lock,
  IconMessage as Message,
  IconPhone as Phone,
  IconPrinter as Printer,
  IconShieldCheck as ShieldCheck,
  IconUpload as Upload,
  IconUserSquareRounded as UserSquare2,
  IconUsers as Users,
} from '@tabler/icons-react';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import classes from './PlatformSecondary.module.css';

const WHATSAPP = 'https://wa.me/2348035300989?text=Hello%20JasadPlus%2C%20I%20run%20a%20secondary%20school%20and%20would%20like%20a%20demo%20of%20ARPIS%20Secondary.';
const PHONE = '+234 803 530 0989';

const pricing = [
  {
    icon: Users,
    title: 'Per student, per term',
    body: 'You pay for the students you actually carry. There is no per-report-card charge, and parents checking results do not add to the bill.',
  },
  {
    icon: Message,
    title: 'SMS at cost',
    body: 'Bulk SMS is billed at the network rate. You see the recipient count and estimated cost before anything is sent.',
  },
  {
    icon: Upload,
    title: 'Migration and setup included',
    body: 'We import your existing student list, set up your first session, class arms and subjects, and train the office team.',
  },
];

const features = [
  {
    icon: ClipboardEdit,
    title: 'Continuous assessment, your way',
    body: 'Configure the scheme your school runs — CA1, CA2, CA3 and the terminal exam — with every component summing to exactly 100 marks.',
  },
  {
    icon: Award,
    title: 'WAEC grading and positions',
    body: 'A1 to F9 grades with credit passes, per-subject statistics (highest, lowest, class mean) and class positions computed per arm, ties handled the official way.',
  },
  {
    icon: CalendarDays,
    title: 'Sessions, terms and cumulative results',
    body: 'Three terms per session with equal-mean or weighted annual averages, transfer students averaged fairly, and promotion verdicts on the third-term report card.',
  },
  {
    icon: UserSquare2,
    title: 'Teacher → Exam Officer → publish',
    body: 'Teachers enter marks as drafts; the exam officer reviews and approves; the school administrator publishes. Every change is audited.',
  },
  {
    icon: Printer,
    title: 'Report cards and a student portal',
    body: 'Branded report cards with affective ratings, attendance, teacher and principal remarks. Students log in with their admission number to see their own results.',
  },
];

const reportRows = [
  { subject: 'English Language', ca1: 8, ca2: 9, ca3: 8, exam: 52, total: 77, grade: 'B2', avg: 68, pos: 4 },
  { subject: 'Mathematics', ca1: 9, ca2: 8, ca3: 9, exam: 60, total: 86, grade: 'A1', avg: 71, pos: 2 },
  { subject: 'Basic Science', ca1: 7, ca2: 8, ca3: 7, exam: 48, total: 70, grade: 'B3', avg: 64, pos: 7 },
  { subject: 'Social Studies', ca1: 8, ca2: 7, ca3: 8, exam: 55, total: 78, grade: 'B2', avg: 69, pos: 3 },
  { subject: 'Computer Studies', ca1: 9, ca2: 9, ca3: 9, exam: 58, total: 85, grade: 'A1', avg: 72, pos: 1 },
];

const gradeClass = {
  A1: classes.gradeA,
  B2: classes.gradeB,
  B3: classes.gradeC,
};

function BrowserFrame({ address, note = 'Sample data', children }) {
  return (
    <div
      className={classes.productFrame}
      role="img"
      aria-label="ARPIS Secondary termly report card showing five subjects, continuous assessment and exam scores, grades, class position and teacher remarks."
    >
      <div className={classes.frameBar} aria-hidden="true">
        <span className={classes.frameDots}><i /><i /><i /></span>
        <span className={classes.frameAddress}>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 018 0v3" />
          </svg>
          {address}
        </span>
        <span className={classes.frameNote}>{note}</span>
      </div>
      <div className={classes.frameBody} aria-hidden="true">{children}</div>
    </div>
  );
}

function ReportPreview() {
  return (
    <BrowserFrame address="arpis.jasadplus.com / report-cards">
      <div className={classes.reportApp}>
        <div className={classes.reportTop}>
          <div>
            <h3 className={classes.reportTopTitle}>Report cards</h3>
            <p className={classes.reportTopSub}>JSS 2A · First term · 2025/2026</p>
          </div>
          <div className={classes.reportTools}>
            <span className={classes.publishedChip}><Check size={7} stroke={3} /> Published</span>
            <span className={classes.miniButton}>Print</span>
          </div>
        </div>

        <div className={classes.reportCard}>
          <div className={classes.reportHead}>
            <div>
              <p className={classes.reportSchool}>Sunrise Secondary School · Ibadan</p>
              <h4 className={classes.reportTitle}>Termly report card</h4>
              <p className={classes.reportMeta}>First term · 2025/2026 · JSS 2A</p>
            </div>
          </div>

          <div className={classes.reportStudent}>
            <div>
              <span className={classes.studentName}>Chidinma Okafor</span>
              <span className={classes.studentMeta}>SUN/2024/018 · JSS 2A</span>
            </div>
            <div className={classes.studentStats}>
              <div className={classes.stat}><span>Position</span><strong>3rd</strong></div>
              <div className={classes.stat}><span>Attendance</span><strong>96%</strong></div>
              <div className={classes.stat}><span>Average</span><strong>79.2</strong></div>
            </div>
          </div>

          <div className={classes.reportTableWrap}>
            <table className={classes.reportTable}>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th className={`${classes.reportNum} ${classes.reportCa}`}>CA1</th>
                  <th className={`${classes.reportNum} ${classes.reportCa}`}>CA2</th>
                  <th className={`${classes.reportNum} ${classes.reportCa}`}>CA3</th>
                  <th className={classes.reportNum}>Exam</th>
                  <th className={classes.reportNum}>Total</th>
                  <th className={classes.reportNum}>Grade</th>
                  <th className={`${classes.reportNum} ${classes.reportAvg}`}>Avg.</th>
                  <th className={classes.reportNum}>Pos.</th>
                </tr>
              </thead>
              <tbody>
                {reportRows.map((row) => (
                  <tr key={row.subject}>
                    <td className={classes.reportName}>{row.subject}</td>
                    <td className={`${classes.reportNum} ${classes.reportCa}`}>{row.ca1}</td>
                    <td className={`${classes.reportNum} ${classes.reportCa}`}>{row.ca2}</td>
                    <td className={`${classes.reportNum} ${classes.reportCa}`}>{row.ca3}</td>
                    <td className={classes.reportNum}>{row.exam}</td>
                    <td className={`${classes.reportNum} ${classes.reportTotal}`}>{row.total}</td>
                    <td className={classes.reportNum}><span className={`${classes.reportGrade} ${gradeClass[row.grade] || ''}`}>{row.grade}</span></td>
                    <td className={`${classes.reportNum} ${classes.reportAvg}`}>{row.avg}</td>
                    <td className={classes.reportNum}>{row.pos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={classes.reportRemarks}>
            <div>
              <span className={classes.remarkLabel}>Teacher&rsquo;s remark</span>
              <p className={classes.remarkBody}>A focused term. Keep up the excellent work in Mathematics and Computer Studies.</p>
            </div>
            <div>
              <span className={classes.remarkLabel}>Principal&rsquo;s remark</span>
              <p className={classes.remarkBody}>Promoted to JSS 3. Next term begins 12 January 2026.</p>
            </div>
          </div>

          <div className={classes.reportFoot}>
            <span>Computed from CA1–CA3 + exam · WAEC grading</span>
            <span><strong>Average 79.2</strong> · Promoted</span>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

/** The ARPIS Secondary platform page — opened from the JasadPlus hub. */
export default function PlatformSecondary({ onSignIn, onRegister, onBack, onOpenDoc }) {
  useEffect(() => {
    document.body.classList.add('arpis-public');
    return () => document.body.classList.remove('arpis-public');
  }, []);

  return (
    <div className={classes.page}>
      <a className={classes.skip} href="#main">Skip to content</a>

      <header className={classes.header}>
        <div className={`${classes.wrap} ${classes.headerInner}`}>
          <div className={classes.headerLeft}>
            {onBack && (
              <button type="button" onClick={onBack} className={classes.hubBack}>
                <ArrowLeft size={13} stroke={1.9} aria-hidden="true" /> JasadPlus
              </button>
            )}
            <div className={classes.wordmark}>
              <span className={classes.wordmarkName}>ARPIS</span>
              <span className={classes.wordmarkSub}>Secondary</span>
            </div>
          </div>
          <nav className={classes.nav} aria-label="Secondary platform">
            <a href="#pricing">Pricing</a>
            <a href="#features">Features</a>
          </nav>
          <button type="button" onClick={onSignIn} className={`${classes.btn} ${classes.btnPrimary} ${classes.btnSm}`}>
            <Lock size={13} stroke={2} aria-hidden="true" /> Sign in
          </button>
        </div>
      </header>

      <main id="main">
        <section className={classes.hero} aria-labelledby="secondary-title">
          <div className={`${classes.wrap} ${classes.heroGrid}`}>
            <div className={classes.heroCopy}>
              <p className={classes.eyebrow}>ARPIS Secondary · A product of JasadPlus</p>
              <h1 id="secondary-title" className={classes.heroTitle}>
                Termly results,{' '}
                <span className={classes.h1Serif}>ready for the classroom.</span>
              </h1>
              <p className={classes.heroLede}>
                Results processing and student records built for Nigerian secondary
                schools — from the first CA test in JSS1 to the promotion verdict on
                the third-term report card.
              </p>
              <div className={classes.heroActions}>
                <button type="button" onClick={onRegister} className={`${classes.btn} ${classes.btnPrimary}`}>
                  Book a demo <ArrowRight size={16} stroke={2} aria-hidden="true" />
                </button>
                <button type="button" onClick={onSignIn} className={`${classes.btn} ${classes.btnSecondary}`}>
                  <Lock size={15} stroke={2} aria-hidden="true" /> Sign in
                </button>
                <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className={classes.textLink}>
                  <WhatsApp size={15} stroke={2} aria-hidden="true" /> WhatsApp us
                </a>
              </div>
              <p className={classes.trust}>
                <ShieldCheck size={15} stroke={1.8} aria-hidden="true" />
                <strong>Per-school database</strong> · School-code staff sign-in
              </p>
            </div>
            <div className={classes.heroVisual}>
              <ReportPreview />
            </div>
          </div>
        </section>

        <section className={classes.pricing} id="pricing" aria-labelledby="pricing-title">
          <div className={classes.wrap}>
            <div className={classes.sectionHead}>
              <p className={classes.eyebrow}>Pricing</p>
              <h2 id="pricing-title" className={classes.sectionTitle}>
                Simple pricing, <span className={classes.muted}>quoted for your roll.</span>
              </h2>
              <p className={classes.sectionLede}>
                Pay for the students you carry, not the reports you print. Every quote is written
                for your school’s roll and term.
              </p>
            </div>
            <div className={classes.pricingGrid}>
              {pricing.map((item) => (
                <article key={item.title} className={classes.priceCard}>
                  <span className={classes.priceIcon}><item.icon size={19} stroke={1.8} aria-hidden="true" /></span>
                  <h3 className={classes.priceTitle}>{item.title}</h3>
                  <p className={classes.priceBody}>{item.body}</p>
                </article>
              ))}
            </div>
            <div className={classes.pricingActions}>
              <button type="button" onClick={onRegister} className={`${classes.btn} ${classes.btnPrimary}`}>
                Book a demo <ArrowRight size={15} stroke={2} aria-hidden="true" />
              </button>
              <a href={`tel:${PHONE.replace(/\s/g, '')}`} className={`${classes.btn} ${classes.btnSecondary}`}>
                <Phone size={15} stroke={2} aria-hidden="true" /> {PHONE}
              </a>
            </div>
          </div>
        </section>

        <section className={classes.features} id="features" aria-labelledby="features-title">
          <div className={classes.wrap}>
            <div className={classes.sectionHead}>
              <p className={classes.eyebrow}>The platform</p>
              <h2 id="features-title" className={classes.sectionTitle}>
                Built around how <span className={classes.muted}>Nigerian schools actually work.</span>
              </h2>
            </div>
            <div className={classes.featureGrid}>
              {features.map((feature) => (
                <article key={feature.title} className={classes.featureCard}>
                  <span className={classes.featureIcon}><feature.icon size={19} stroke={1.8} aria-hidden="true" /></span>
                  <h3 className={classes.featureTitle}>{feature.title}</h3>
                  <p className={classes.featureBody}>{feature.body}</p>
                </article>
              ))}
              <article className={classes.privacyCard}>
                <span className={classes.privacyIcon}><ShieldCheck size={20} stroke={1.8} aria-hidden="true" /></span>
                <h3 className={classes.privacyTitle}>Private by design</h3>
                <p className={classes.privacyBody}>
                  Every school gets its own private database. No other school can ever
                  see your students, and every staff account is scoped to your school
                  by its school code.
                </p>
                <ul className={classes.privacyList}>
                  {['Per-school database isolation', 'School-code staff sign-in', 'Nightly backups'].map((item) => (
                    <li key={item} className={classes.privacyItem}>
                      <ChevronRight size={13} stroke={2} aria-hidden="true" /> {item}
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className={classes.footer}>
        <div className={`${classes.wrap} ${classes.footerInner}`}>
          <img src={jpLogoWhite} alt="JasadPlus Services International Limited" className={classes.logoFooter} />
          <div className={classes.footerLinks}>
            <a href={`tel:${PHONE.replace(/\s/g, '')}`} className={classes.footerLink}>{PHONE}</a>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className={classes.footerLink}>WhatsApp</a>
            <button type="button" onClick={() => onOpenDoc?.('privacy')} className={classes.footerLink}>Privacy Policy</button>
            <button type="button" onClick={() => onOpenDoc?.('terms')} className={classes.footerLink}>Terms of Service</button>
            <span className={classes.footerCopy}>© {new Date().getFullYear()} JasadPlus Services International Limited</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
