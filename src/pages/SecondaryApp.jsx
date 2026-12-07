import { motion } from 'framer-motion';
import { LogOut, School, ShieldCheck, Clock } from 'lucide-react';
import { useInstitution } from '../lib/useInstitution';

const RED = '#c8282c';
const RED_DEEP = '#8f1f22';
const BLUE_DEEP = '#1b3a6b';

const ROLE_LABELS = {
  Student: 'Student',
  Teacher: 'Teacher',
  ExamOfficer: 'Exam Officer',
  SchoolAdmin: 'School Administrator',
};

/**
 * ARPIS Secondary signed-in shell. Placeholder while the staff portals land:
 * sign-out works and session info shows; portal pages mount here next.
 */
export default function SecondaryApp({ onSignOut }) {
  const profile = useInstitution();
  let username = '';
  let role = '';
  try {
    role = localStorage.getItem('arpis_role') || '';
    username = JSON.parse(atob((localStorage.getItem('arpis_token') || '.').split('.')[1])).sub || '';
  } catch { /* storage may be unavailable — anonymous shell */ }
  const roleLabel = ROLE_LABELS[role] || role || 'Signed in';

  return (
    <div className="min-h-screen font-sans text-white" style={{ background: `linear-gradient(160deg, ${BLUE_DEEP} 0%, ${RED_DEEP} 130%)` }}>
      <div
        aria-hidden
        className="fixed inset-0 opacity-[0.06] pointer-events-none"
        style={{ backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
      />
      <div className="relative max-w-xl mx-auto px-6 pt-24 pb-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="doc-sheet rounded-2xl p-8 text-ink"
        >
          <div className="flex items-center gap-3 pb-5 border-b border-line">
            <div className="w-11 h-11 rounded-xl grid place-items-center shrink-0" style={{ background: RED }}>
              <School size={21} className="text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold tracking-tight">
                {profile?.display_name || 'ARPIS Secondary'}
              </h1>
              <p className="text-[12px] text-mute">ARPIS Secondary — signed in</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 text-[13.5px]">
            <div className="rounded-xl border border-line bg-[#fafbfd] px-4 py-3">
              <dt className="text-[11px] font-mono tracking-[0.14em] uppercase text-mute">Signed in as</dt>
              <dd className="mt-1 font-medium font-mono text-[13.5px] break-all">{username}</dd>
            </div>
            <div className="rounded-xl border border-line bg-[#fafbfd] px-4 py-3">
              <dt className="text-[11px] font-mono tracking-[0.14em] uppercase text-mute">Role</dt>
              <dd className="mt-1">
                <span className="inline-flex items-center gap-1.5 text-white text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: RED }}>
                  <ShieldCheck size={12} /> {roleLabel}
                </span>
              </dd>
            </div>
          </dl>

          <div className="mt-5 rounded-xl border px-4 py-3.5 text-[13px] leading-relaxed"
            style={{ borderColor: '#f0d9a8', background: '#fdf6e7', color: '#6b5518' }}>
            <div className="flex items-start gap-2.5">
              <Clock size={15} className="mt-0.5 shrink-0" />
              <span>
                The staff portals (score entry, review and publishing) and the student
                results portal are arriving with the next releases of this platform. Your
                account, school and session are live and secure.
              </span>
            </div>
          </div>

          <button
            onClick={onSignOut}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl text-white font-semibold px-6 py-3.5 text-[14.5px] transition-opacity hover:opacity-90 shadow-lg"
            style={{ background: RED }}
          >
            <LogOut size={15} /> Sign out
          </button>
        </motion.div>

        <p className="mt-8 text-center text-[10.5px] font-mono tracking-[0.2em] uppercase text-white/40">
          ARPIS Secondary — a product of JasadPlus Services International
        </p>
      </div>
    </div>
  );
}
