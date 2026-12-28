import { useEffect } from 'react';
import { IconArrowLeft as ArrowLeft, IconShieldCheck as ShieldCheck } from '@tabler/icons-react';
import classes from './Legal.module.css';

const SECTIONS = [
  {
    h: '1. Who we are (the data controller)',
    p: [
      'ARPIS — the Automated Results Processing & Information System — is operated by JasadPlus Services International Limited (RC 902237), 9 Ajasa Street, behind Tafawa Balewa Square Complex, Onikan, Lagos Island, Lagos ("JasadPlus", "we", "us").',
      'Under the Nigeria Data Protection Act (NDPA) 2023, JasadPlus is the data controller for the account, usage and notification data described below. Your institution is the data controller of the academic records it imports and maintains on the platform (student names, matriculation numbers, sex/date of birth, contact details, marks, grades, GPA/CGPA), acting through its registry administrators. We process that academic data only as the platform provider acting on the institution’s documented instructions.',
    ],
  },
  {
    h: '2. Data we process',
    p: [
      'Institution-imported records: students’ matriculation numbers, names, sex, dates of birth, study programmes, levels, departments, course registrations and marks — provided by your institution from its own records (Import Workbook or legacy database).',
      'Account data: registry staff usernames, password hashes (bcrypt), roles, last sign-in, optional multi-factor enrolment data, and the audit trail of mark changes (who changed what, and when).',
      'Operational data: email addresses used for signup confirmations, approval and backup notifications; backup copies of institutional databases; imported database files held on our file store strictly to restore your records.',
    ],
  },
  {
    h: '3. Why we process it (purposes and lawful basis)',
    p: [
      'To deliver the service your institution engaged: results computation, broadsheets, transcript and result-slip generation, carry-over tracking and reporting (performance of a contract).',
      'To keep the platform secure: authentication, MFA, brute-force throttling, audit trails (our legitimate interests, and compliance with legal obligations).',
      'To notify institutions and registry admins: signup confirmations, approval notices, backup failure alerts (contractual communication; consent via the mailbox the institution supplies).',
      'To comply with applicable Nigerian law, including record-keeping and audit expectations for educational institutions.',
    ],
  },
  {
    h: '4. Third parties we rely on',
    p: [
      'Supabase (database and file storage), Railway (application hosting), Resend (transactional email delivery) — each acts as our processor/sub-processor under contract. Institutional academic data is stored in the institution’s own dedicated database; no other institution can access it.',
      'We do not sell personal data, and we do not use student records for advertising or profiling.',
    ],
  },
  {
    h: '5. Security',
    p: [
      'Transport-level encryption (HTTPS/TLS) for browser and API traffic; password hashing with bcrypt; optional two-factor authentication (TOTP); staged imports that never alter live records until reviewed; atomic database replacements with timestamped backups; per-institution database isolation; audit trails for score changes; brute-force throttling on sign-in.',
    ],
  },
  {
    h: '6. Retention',
    p: [
      'Academic records are retained for as long as the institution remains on the platform and in line with the record-keeping expectations of Nigerian education authorities. Fourteen rolling database backups are kept per institution; older ones are deleted automatically. Rejected signup databases are deleted with their profiles.',
    ],
  },
  {
    h: '7. Your rights under the NDPA',
    p: [
      'Data subjects (students and staff) may request access to, correction of, or deletion of personal data, object to or restrict processing, and lodge complaints with the Nigerian Data Protection Commission (NDPC). Registry administrators exercise most rights directly inside the platform (correction of records, deactivation of accounts, deletion via replacements).',
      'To exercise a right against JasadPlus as controller (e.g. deletion of an account or backup), contact us using section 10. We respond within 30 days.',
    ],
  },
  {
    // DRAFT — this section must be reviewed by a data protection lawyer before
    // publication: it describes the ARPIS Secondary product, whose data subjects
    // are mainly children, and the division of duties with the school under the NDPA.
    h: '8. Children, protected persons and ARPIS Secondary',
    p: [
      'ARPIS Secondary is used by secondary schools, so the platform mainly processes personal data of pupils who are children under the age of 18, together with data about their parents or guardians. For that data the school is the data controller and JasadPlus processes it only on the school’s documented instructions as the platform provider.',
      'Pupil data processed: name, admission number, class and arm, date of birth, sex, photographs where the school uploads them, guardian names and contact details, attendance and affective/behavioural records, continuous-assessment and examination marks, report-card remarks and, where the school records them, fee balances. We process only what the school supplies, and we never use pupils’ data for advertising, profiling or any purpose of our own.',
      'The school is responsible for identifying a lawful basis for processing each pupil’s data and, where the NDPA requires it, for obtaining and recording verifiable consent from a parent or guardian — for example before a pupil’s photograph or published report card is made available. The school should also designate a data protection officer where the NDPA requires one and consider a data protection impact assessment before adopting the platform. A school should not upload a pupil’s data until its basis or consent is in place.',
      'Safeguards for minors: access is role-based, so a teacher sees only the classes assigned to them and a parent or guardian sees only their own ward’s records; report cards and the pupil portal sit behind sign-in and are never publicly listed or indexed; exports are produced on request by authorised staff; and each school’s records are isolated in the school’s own database.',
      'Parents and guardians may ask to see, correct or delete their child’s data through the school in the first instance, and the school can exercise most of those rights directly in the platform. Where a request concerns JasadPlus as processor, we act on the school’s instruction. Complaints may also be made to the Nigerian Data Protection Commission. A pupil aged 18 or over may exercise these rights directly.',
      'Tertiary institutions on ARPIS expect their students to be adults; where a student of any institution may still be a minor, the same division of responsibility applies — the institution holds any required parental or guardian consent.',
    ],
  },
  {
    h: '9. Changes to this policy',
    p: [
      'We will post any changes here with an updated effective date, and notify registered institutions materially affected by a change.',
    ],
  },
];

export default function PrivacyPolicy({ onBack }) {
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
                <ShieldCheck size={20} stroke={2} aria-hidden="true" />
              </span>
              <p className={classes.eyebrow}>Legal · ARPIS by JasadPlus</p>
              <h1 className={classes.docTitle}>Privacy Policy</h1>
              <p className={classes.docMeta}>
                Effective <b>1 December 2026</b> · ARPIS by JasadPlus Services International Limited
              </p>
            </header>

            <div className={classes.prose}>
              <p className={classes.lead}>
                This policy explains how the ARPIS platform handles personal data. It applies to
                <b> arpisbackend-production.up.railway.app</b> and every institution instance served from it.
              </p>

              {SECTIONS.map((s) => (
                <section key={s.h} className={classes.section}>
                  <h2 className={classes.sectionHeading}>{s.h}</h2>
                  {s.p.map((para, i) => (
                    <p key={i} className={classes.para}>{para}</p>
                  ))}
                </section>
              ))}

              <div className={classes.contact}>
                <h2 className={classes.sectionHeading}>10. How to reach us</h2>
                <p className={classes.para}>
                  Data protection matters: <b>info@jasadplus.com</b> · <b>+44 7810558239 · +234 803 530 0989</b><br />
                  JasadPlus Services International Limited (RC 902237) · 9 Ajasa Street, behind Tafawa Balewa Square Complex,
                  Onikan, Lagos Island, Lagos.<br /><br />
                  You may also contact the <b>Nigerian Data Protection Commission</b> if you are unsatisfied with our response.
                </p>
                <p className={classes.termsNote}>
                  Terms of use: see the <b>Terms of Service</b> page, which forms part of the platform agreement.
                </p>
              </div>
            </div>
          </article>

          <p className={classes.footerNote}>
            ARPIS is a product of <b>JasadPlus Services International Limited</b> · RC 902237 · <span className={classes.footerAccent}>ValuePlus Services Guaranteed</span>
          </p>
        </div>
      </main>
    </div>
  );
}
