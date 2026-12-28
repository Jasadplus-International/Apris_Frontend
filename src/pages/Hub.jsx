import { useEffect } from 'react';
import {
  IconArrowRight as ArrowRight,
  IconChevronRight as ChevronRight,
  IconMail as Mail,
  IconSchool as School,
  IconShieldCheck as ShieldCheck,
  IconWorld as Globe2,
} from '@tabler/icons-react';
import jpLogo from '../assets/jasadplus_logo.png';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import classes from './Hub.module.css';

const COMPANY = 'JasadPlus Services International Limited';

/**
 * The JasadPlus company hub — the front door of the whole platform.
 * Presents the two ARPIS products; each opens its own platform page.
 */
export default function Hub({ onSelect, onOpenDoc }) {
  useEffect(() => {
    document.body.classList.add('arpis-public');
    return () => document.body.classList.remove('arpis-public');
  }, []);

  return (
    <div className={classes.page}>
      <a className={classes.skip} href="#main">Skip to content</a>

      <header className={classes.header}>
        <div className={`${classes.wrap} ${classes.headerInner}`}>
          <img src={jpLogo} alt={COMPANY} className={classes.logo} />
          <span className={classes.headerTag}>ValuePlus services guaranteed</span>
        </div>
      </header>

      <main id="main">
        <section className={classes.hero} aria-labelledby="hub-title">
          <div className={classes.wrap}>
            <p className={classes.eyebrow}>JasadPlus Services International Limited · RC 902237</p>
            <h1 id="hub-title" className={classes.heroTitle}>
              One company.<br />{' '}
              <em>Every academic record.</em>
            </h1>
            <p className={classes.heroLede}>
              JasadPlus builds the ARPIS platforms — results processing and records systems
              engineered for Nigerian institutions, from secondary schools to universities.
              Choose your platform below.
            </p>
            <a href="#platforms" className={`${classes.btn} ${classes.btnPrimary}`}>
              Choose your platform <ArrowRight size={16} stroke={2} aria-hidden="true" />
            </a>
          </div>
        </section>

        <section className={classes.platforms} id="platforms" aria-labelledby="platforms-title">
          <div className={classes.wrap}>
            <div className={classes.sectionHead}>
              <p className={classes.eyebrow}>The ARPIS platforms</p>
              <h2 id="platforms-title" className={classes.sectionTitle}>
                Two products. <span className={classes.muted}>One engineering standard.</span>
              </h2>
              <p className={classes.sectionLede}>
                Separate products with their own workflows and databases — sharing one
                engineering standard and one support team.
              </p>
            </div>

            <div className={classes.platformGrid}>
              <button
                type="button"
                onClick={() => onSelect('university')}
                className={`${classes.platformCard} ${classes.platformUniversity}`}
              >
                <span className={classes.cardTop}>
                  <span className={classes.cardIcon}><School size={22} stroke={1.8} aria-hidden="true" /></span>
                  <span className={classes.cardBadge}>Universities · Colleges · Polytechnics</span>
                </span>
                <span className={classes.cardTitle}>ARPIS University</span>
                <span className={classes.cardBody}>
                  Course results, departmental broadsheets, transcripts and GPA/CGPA processing —
                  from legacy database import to signed official PDFs.
                </span>
                <span className={classes.cardList}>
                  {['Legacy .mdb import with staged verification',
                    'Departmental broadsheets & university results sheets',
                    'Grading, carry-overs and audit trails built in'].map((item) => (
                    <span key={item} className={classes.cardListItem}>
                      <ChevronRight size={13} stroke={2} className={classes.cardChevron} aria-hidden="true" />
                      {item}
                    </span>
                  ))}
                </span>
                <span className={`${classes.cardCta} ${classes.cardCtaPrimary}`}>
                  Enter ARPIS University <ArrowRight size={15} stroke={2} className={classes.cardArrow} aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelect('secondary')}
                className={`${classes.platformCard} ${classes.platformSecondary}`}
              >
                <span className={classes.cardTop}>
                  <span className={classes.cardIcon}><School size={22} stroke={1.8} aria-hidden="true" /></span>
                  <span className={`${classes.cardBadge} ${classes.cardNew}`}>New</span>
                </span>
                <span className={classes.cardTitle}>ARPIS Secondary</span>
                <span className={classes.cardBody}>
                  Termly results, class positions and printable report cards for Nigerian
                  secondary schools — with a student portal.
                </span>
                <span className={classes.cardList}>
                  {['Configurable continuous assessment (CA1–CA3 + exam)',
                    'WAEC A1–F9 grading and class positions',
                    'Teacher → Exam Officer → publishing workflow'].map((item) => (
                    <span key={item} className={classes.cardListItem}>
                      <ChevronRight size={13} stroke={2} className={classes.cardChevron} aria-hidden="true" />
                      {item}
                    </span>
                  ))}
                </span>
                <span className={`${classes.cardCta} ${classes.cardCtaSecondary}`}>
                  Enter ARPIS Secondary <ArrowRight size={15} stroke={2} className={classes.cardArrow} aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>
        </section>

        <section className={classes.company} id="company" aria-labelledby="company-title">
          <div className={`${classes.wrap} ${classes.companyGrid}`}>
            <div>
              <h2 id="company-title" className={classes.companyHeading}>Who we are</h2>
              <p className={classes.companyBody}>
                JasadPlus Services International Limited is an IT solutions company
                (RC 902237). ARPIS is our flagship records platform — trusted with
                institutional results data by design: one database per institution,
                staged imports and full audit trails.
              </p>
            </div>
            <div>
              <h2 className={classes.companyHeading}>Safe by design</h2>
              <ul className={classes.companyList}>
                {['Every institution gets its own private database',
                  'Two-factor sign-in for staff accounts',
                  'Nightly backups with documented recovery'].map((item) => (
                  <li key={item} className={classes.companyListItem}>
                    <ShieldCheck size={14} stroke={1.9} className={classes.companyIcon} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className={classes.companyHeading}>Talk to us</h2>
              <p className={classes.companyBody}>
                Ready to bring your institution onto ARPIS? Pick your platform above
                and register — or write to us and we will walk you through it.
              </p>
              <div className={classes.contactRow}>
                <Globe2 size={14} stroke={1.8} className={classes.contactIcon} aria-hidden="true" />
                <a href="https://jasadplus.com" target="_blank" rel="noreferrer">jasadplus.com</a>
                <Mail size={14} stroke={1.8} className={classes.contactIconSpaced} aria-hidden="true" />
                <a href="mailto:info@jasadplus.com">info@jasadplus.com</a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={classes.footer}>
        <div className={`${classes.wrap} ${classes.footerInner}`}>
          <img src={jpLogoWhite} alt={COMPANY} className={classes.logoFooter} />
          <div className={classes.footerLinks}>
            <button type="button" onClick={() => onOpenDoc?.('privacy')} className={classes.footerLink}>Privacy Policy</button>
            <button type="button" onClick={() => onOpenDoc?.('terms')} className={classes.footerLink}>Terms of Service</button>
            <span className={classes.footerCopy}>© {new Date().getFullYear()} {COMPANY}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
