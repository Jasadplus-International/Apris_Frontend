import { useEffect } from 'react';
import { IconArrowLeft as ArrowLeft, IconFileSpreadsheet as FileSpreadsheet } from '@tabler/icons-react';
import classes from './Legal.module.css';

const RED = '#c8282c'; // brand red — the one accent on the otherwise ink-and-paper sheet

const SECTIONS = [
  {
    h: '1. Agreement',
    p: [
      'These Terms of Service ("Terms") govern use of the ARPIS platform — the Automated Results Processing & Information System — provided by JasadPlus Services International Limited (RC 902237), ("JasadPlus", "we", "us") to an institution ("you", "the Institution"). Access by individual staff accounts is on behalf of the Institution and bound by these Terms.',
    ],
  },
  {
    h: '2. The service',
    p: [
      'ARPIS provides: institution database hosting with per-institution isolation; legacy record import; grade, GPA and CGPA computation on the official scale; generation of departmental broadsheets, university results sheets, cover pages, summaries, transcripts and session result slips; carry-over tracking; backups and audit trails.',
      'The platform reproduces the grading rules and report formats your registry already operates. Generated documents are official records of the Institution once approved through its own control process.',
    ],
  },
  {
    h: '3. Institution responsibilities',
    p: [
      'You are responsible for: the accuracy and lawfulness of records you import and entry of marks; maintaining the confidentiality of staff credentials; designating administrators; obtaining any consents required from data subjects for processing their academic records; and using the audit trail to review changes to marks.',
    ],
  },
  {
    h: '4. Acceptable use',
    p: [
      'Accounts are for the named individual and institution only. You must not: attempt to access another institution’s data; probe or interfere with the platform’s security; share accounts; scrape, reverse-engineer or resell the service; upload unlawful content; or use the platform to process data for parties other than your institution.',
      'We may suspend accounts or institutions that breach this section, with notice where practical.',
    ],
  },
  {
    h: '5. Availability and backups',
    p: [
      'We aim for continuous availability and maintain nightly automated backups (a rolling window is retained per institution) plus backups taken at every record replacement. Planned maintenance is announced to registered contacts. Free-tier hosting may introduce brief delays; paid tiers reduce these.',
    ],
  },
  {
    h: '6. Intellectual property',
    p: [
      'ARPIS, its source code, workflows, report formats and materials remain the intellectual property of JasadPlus Services International Limited. The Institution retains full ownership of its own records and of documents generated from them.',
    ],
  },
  {
    h: '7. Fees',
    p: [
      'Deployment, training and support are billed per the quotation agreed with the Institution. Hosting tiers may change per the plan the Institution selects; material changes are communicated in advance.',
    ],
  },
  {
    h: '8. Limitation of liability',
    p: [
      'The platform is provided with reasonable skill and care, and backups are maintained for continuity, but to the maximum extent permitted by law JasadPlus’s total liability arising from the service is limited to the fees paid by the Institution for the then-current cycle. JasadPlus is not liable for indirect or consequential loss, or for loss arising from records the Institution enters incorrectly or from use of compromised Institution credentials.',
    ],
  },
  {
    h: '9. Governning law',
    p: [
      'These Terms are governed by the laws of the Federal Republic of Nigeria, and disputes are subject to the courts of Lagos State, Nigeria.',
    ],
  },
  {
    h: '10. Contact',
    p: [
      'JasadPlus Services International Limited (RC 902237) · 9 Ajasa Street, behind Tafawa Balewa Square Complex, Onikan, Lagos Island · info@jasadplus.com · +44 7810558239 · +234 803 530 0989. Data protection matters: see the Privacy Policy.',
    ],
  },
];

export default function TermsPage({ onBack }) {
  useEffect(() => {
    document.body.classList.add('arpis-public');
    return () => document.body.classList.remove('arpis-public');
  }, []);

  return (
    <div className={classes.page}>
      <header className={classes.top}>
        <div className={`${classes.wrap} ${classes.topInner}`}>
          <button type="button" onClick={() => onBack?.()} className={classes.back}>
            <ArrowLeft size={14} stroke={1.9} aria-hidden="true" /> Back
          </button>
          <div className={classes.wordmark}>
            <span className={classes.wordmarkName}>ARPIS</span>
            <span className={classes.wordmarkSub}>by JasadPlus</span>
          </div>
        </div>
      </header>

      <main className={classes.main}>
        <div className={classes.wrap}>
          <article className={classes.sheet}>
            <header className={classes.docHead}>
              <span className={classes.docIcon}>
                <FileSpreadsheet size={20} stroke={2} aria-hidden="true" />
              </span>
              <p className={classes.eyebrow}>Legal · ARPIS by JasadPlus</p>
              <h1 className={classes.docTitle}>Terms of Service</h1>
              <p className={classes.docMeta}>
                Effective <b>1 December 2026</b> · ARPIS by JasadPlus Services International Limited
              </p>
            </header>

            <div className={classes.prose}>
              <p className={classes.lead}>
                Plain-language terms for the ARPIS platform. Nothing here reduces your rights under the Nigeria
                Data Protection Act 2023 — see the <b>Privacy Policy</b> for data protection detail.
              </p>

              {SECTIONS.map((s) => (
                <section key={s.h} className={classes.section}>
                  <h2 className={classes.sectionHeading}>{s.h}</h2>
                  {s.p.map((para, i) => (
                    <p key={i} className={classes.para}>{para}</p>
                  ))}
                </section>
              ))}
            </div>
          </article>

          <p className={classes.footerNote}>
            <span className={classes.footerAccent} style={{ color: RED }}>ValuePlus Services Guaranteed</span> · RC 902237
          </p>
        </div>
      </main>
    </div>
  );
}
