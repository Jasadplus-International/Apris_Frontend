import { motion } from 'framer-motion';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

const BLUE_DEEP = '#1b3a6b';
const RED = '#c8282c';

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
    h: '8. Children and protected persons',
    p: [
      'Students of tertiary institutions are expected to be adults; where a data subject may be a minor, the processing is carried out on behalf of the institution, which bears responsibility for any required parental or guardian consent under NDPA sections applicable to children’s data.',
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
  return (
    <div className="min-h-screen font-sans" style={{ background: '#f4f7fb' }}>
      <div className="max-w-3xl mx-auto px-6 py-10">
        <button onClick={onBack} className="inline-flex items-center gap-1.5 text-[13px] text-mute hover:text-ink transition-colors">
          <ArrowLeft size={14} /> Back
        </button>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="doc-sheet rounded-2xl p-8 mt-6">
          <div className="flex items-center gap-3 pb-6 border-b border-line">
            <div className="w-11 h-11 rounded-xl grid place-items-center shrink-0" style={{ background: BLUE_DEEP }}>
              <ShieldCheck size={20} className="text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink tracking-tight">Privacy Policy</h1>
              <p className="text-[12px] text-mute mt-0.5">Effective <b>1 December 2026</b> · ARPIS by JasadPlus Services International Limited</p>
            </div>
          </div>
          <p className="mt-6 text-[13px] text-mute">
            This policy explains how the ARPIS platform handles personal data. It applies to
            <b> arpisbackend-production.up.railway.app</b> and every institution instance served from it.
          </p>
          {SECTIONS.map((s) => (
            <motion.section key={s.h} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mt-8">
              <h2 className="font-display text-[17px] font-semibold text-ink">{s.h}</h2>
              {s.p.map((para, i) => (
                <p key={i} className="mt-3 text-[13.5px] leading-relaxed text-mute">{para}</p>
              ))}
            </motion.section>
          ))}
          <div className="mt-10 pt-6 border-t border-line">
            <h2 className="font-display text-[17px] font-semibold text-ink">10. How to reach us</h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-mute">
              Data protection matters: <b>info@jasadplus.com</b> · <b>+44 7810558239 · +234 803 530 0989</b><br />
              JasadPlus Services International Limited (RC 902237) · 9 Ajasa Street, behind Tafawa Balewa Square Complex,
              Onikan, Lagos Island, Lagos.<br /><br />
              You may also contact the <b>Nigerian Data Protection Commission</b> if you are unsatisfied with our response.
            </p>
            <p className="mt-4 text-[12px] text-mute">Terms of use: see the <b>Terms of Service</b> page, which forms part of the platform agreement.</p>
          </div>
        </motion.div>
        <p className="text-center text-[11px] text-mute py-8">
          ARPIS is a product of <b>JasadPlus Services International Limited</b> · RC 902237 · <span style={{ color: RED, fontStyle: 'italic' }}>ValuePlus Services Guaranteed</span>
        </p>
      </div>
    </div>
  );
}
