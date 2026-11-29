import { motion } from 'framer-motion';
import { ArrowLeft, FileSpreadsheet } from 'lucide-react';

const BLUE_DEEP = '#1b3a6b';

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
  return (
    <div className="min-h-screen font-sans" style={{ background: '#f4f7fb' }}>
      <div className="max-w-3xl mx-auto px-6 py-10">
        <button onClick={onBack} className="inline-flex items-center gap-1.5 text-[13px] text-mute hover:text-ink transition-colors">
          <ArrowLeft size={14} /> Back
        </button>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="doc-sheet rounded-2xl p-8 mt-6">
          <div className="flex items-center gap-3 pb-6 border-b border-line">
            <div className="w-11 h-11 rounded-xl grid place-items-center shrink-0" style={{ background: BLUE_DEEP }}>
              <FileSpreadsheet size={20} className="text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink tracking-tight">Terms of Service</h1>
              <p className="text-[12px] text-mute mt-0.5">Effective <b>1 December 2026</b> · ARPIS by JasadPlus Services International Limited</p>
            </div>
          </div>
          <p className="mt-6 text-[13px] text-mute">
            Plain-language terms for the ARPIS platform. Nothing here reduces your rights under the Nigeria
            Data Protection Act 2023 — see the <b>Privacy Policy</b> for data protection detail.
          </p>
          {SECTIONS.map((s) => (
            <motion.section key={s.h} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mt-8">
              <h2 className="font-display text-[17px] font-semibold text-ink">{s.h}</h2>
              {s.p.map((para, i) => (
                <p key={i} className="mt-3 text-[13.5px] leading-relaxed text-mute">{para}</p>
              ))}
            </motion.section>
          ))}
        </motion.div>
        <p className="text-center text-[11px] text-mute py-8">
          <span style={{ color: RED, fontStyle: 'italic' }}>ValuePlus Services Guaranteed</span> · RC 902237
        </p>
      </div>
    </div>
  );
}
