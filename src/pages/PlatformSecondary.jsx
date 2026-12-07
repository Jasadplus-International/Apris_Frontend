import { motion } from 'framer-motion';
import {
  ArrowLeft, ClipboardEdit, Award, Printer, UserSquare2, Lock, School,
  ChevronRight, CalendarDays,
} from 'lucide-react';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';

const RED = '#c8282c';
const RED_DEEP = '#8f1f22';
const BLUE_DEEP = '#1b3a6b';

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1], delay },
});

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

/** The ARPIS Secondary platform page — opened from the JasadPlus hub. */
export default function PlatformSecondary({ onSignIn, onRegister, onBack, onOpenDoc }) {
  return (
    <div className="min-h-screen font-sans" style={{ background: '#f4f7fb', color: '#16233c' }}>
      {/* ===== TOP BAR ===== */}
      <header className="sticky top-0 z-40 backdrop-blur border-b border-white/10" style={{ background: RED_DEEP }}>
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <button onClick={onBack} className="inline-flex items-center gap-1.5 text-white/60 hover:text-white text-[13px] transition-colors">
            <ArrowLeft size={14} /> JasadPlus
          </button>
          <button
            onClick={onSignIn}
            className="inline-flex items-center gap-2 rounded-lg text-white text-[13px] font-semibold px-4 py-2.5 transition-opacity hover:opacity-90 shadow-lg"
            style={{ background: RED }}
          >
            <Lock size={14} /> Sign in
          </button>
        </div>
      </header>

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(150deg, ${RED_DEEP} 0%, ${RED} 72%, #e06064 125%)` }}>
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
        <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-20 md:pb-28">
          <motion.div {...fade(0)} className="inline-flex items-center gap-3">
            <div className="w-14 h-14 rounded-xl grid place-items-center bg-white/15 backdrop-blur">
              <School size={27} className="text-white" strokeWidth={2} />
            </div>
            <span className="text-[11px] font-mono tracking-[0.2em] uppercase text-white/60">
              A product of JasadPlus Services International
            </span>
          </motion.div>
          <motion.h1 {...fade(0.06)} className="mt-6 font-display font-bold tracking-tight text-4xl md:text-6xl leading-[1.05]">
            ARPIS Secondary
          </motion.h1>
          <motion.p {...fade(0.12)} className="mt-5 max-w-2xl text-[15.5px] md:text-[17px] leading-relaxed text-white/85">
            Results processing and student records built for Nigerian secondary
            schools — from the first CA test in JSS1 to the promotion verdict on
            the third-term report card.
          </motion.p>
          <motion.div {...fade(0.18)} className="mt-8 flex flex-wrap gap-3">
            <button
              onClick={onRegister}
              className="inline-flex items-center gap-2 rounded-xl bg-white text-[14px] font-semibold px-6 py-3.5 shadow-lg transition-transform hover:scale-[1.01]"
              style={{ color: RED_DEEP }}
            >
              Register your school
            </button>
            <button
              onClick={onSignIn}
              className="inline-flex items-center gap-2 rounded-xl text-white text-[14px] font-semibold px-6 py-3.5 border border-white/40 transition-colors hover:bg-white/10"
            >
              <Lock size={15} /> Sign in
            </button>
          </motion.div>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section id="features" className="max-w-6xl mx-auto px-6 py-14 md:py-20">
        <motion.h2 {...fade(0)} className="font-display font-bold tracking-tight text-2xl md:text-3xl text-ink">
          Built around how Nigerian schools actually work
        </motion.h2>
        <div className="mt-8 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <motion.div {...fade(0.05 + i * 0.04)} key={f.title} className="doc-sheet rounded-2xl p-6 border border-line">
              <div className="w-10 h-10 rounded-lg grid place-items-center" style={{ background: '#fbeeee', color: RED }}>
                <f.icon size={19} strokeWidth={2} />
              </div>
              <h3 className="mt-4 font-display text-[17px] font-semibold text-ink">{f.title}</h3>
              <p className="mt-2 text-[13px] text-mute leading-relaxed">{f.body}</p>
            </motion.div>
          ))}
          <motion.div {...fade(0.05 + features.length * 0.04)} className="rounded-2xl p-6 border border-line text-white" style={{ background: BLUE_DEEP }}>
            <h3 className="font-display text-[17px] font-semibold">Private by design</h3>
            <p className="mt-2 text-[13px] text-white/75 leading-relaxed">
              Every school gets its own private database. No other school can ever
              see your students, and staff accounts carry two-factor sign-in.
            </p>
            <ul className="mt-3 space-y-1.5 text-[12.5px] text-white/75">
              {['Per-school database isolation', 'MFA for staff logins', 'Nightly backups'].map((x) => (
                <li key={x} className="flex items-start gap-2">
                  <ChevronRight size={13} className="mt-0.5 shrink-0 text-white/50" /> {x}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-line" style={{ background: BLUE_DEEP }}>
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-white/55">
          <img src={jpLogoWhite} alt="JasadPlus Services International Limited" className="h-9 object-contain" />
          <div className="flex flex-wrap items-center gap-5 text-[12.5px]">
            <button onClick={() => onOpenDoc?.('privacy')} className="hover:text-white transition-colors">Privacy Policy</button>
            <button onClick={() => onOpenDoc?.('terms')} className="hover:text-white transition-colors">Terms of Service</button>
            <span className="text-[11px]">© {new Date().getFullYear()} JasadPlus Services International Limited</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
