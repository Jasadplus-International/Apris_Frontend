import { motion } from 'framer-motion';
import {
  GraduationCap, School, ArrowRight, ShieldCheck, ChevronRight, Globe2, Mail,
} from 'lucide-react';
import jpLogo from '../assets/jasadplus_logo.png';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';

const COMPANY = 'JasadPlus Services International Limited';
const BLUE_DEEP = '#1b3a6b';
const BLUE = '#2c5697';
const BLUE_LIGHT = '#3e7cc4';
const RED = '#c8282c';

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1], delay },
});

/**
 * The JasadPlus company hub — the front door of the whole platform.
 * Presents the two ARPIS products; each opens its own platform page.
 */
export default function Hub({ onSelect, onOpenDoc }) {
  return (
    <div className="min-h-screen font-sans" style={{ background: '#f4f7fb', color: '#16233c' }}>
      {/* ===== TOP BAR ===== */}
      <header className="sticky top-0 z-40 backdrop-blur border-b border-line bg-white/90">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <img src={jpLogo} alt={COMPANY} className="h-10 object-contain" />
          <span className="hidden md:block text-[11px] font-mono tracking-[0.18em] uppercase text-mute">
            ValuePlus services guaranteed
          </span>
        </div>
      </header>

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(150deg, ${BLUE_DEEP} 0%, ${BLUE} 78%, ${BLUE_LIGHT} 130%)` }}>
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
        <div className="relative max-w-6xl mx-auto px-6 pt-14 pb-16 md:pt-20 md:pb-24">
          <motion.p {...fade(0)} className="text-[11px] font-mono tracking-[0.2em] uppercase text-white/55">
            JasadPlus Services International Limited · RC 902237
          </motion.p>
          <motion.h1
            {...fade(0.06)}
            className="mt-4 font-display font-bold tracking-tight text-4xl md:text-6xl leading-[1.05]"
          >
            One company.<br />
            <span className="text-white/70">Every academic record.</span>
          </motion.h1>
          <motion.p {...fade(0.12)} className="mt-6 max-w-xl text-[15px] md:text-[16.5px] leading-relaxed text-white/80">
            JasadPlus builds the ARPIS platforms — results processing and records
            systems engineered for Nigerian institutions, from secondary schools
            to universities. Choose your platform below.
          </motion.p>
        </div>
      </section>

      {/* ===== THE TWO PLATFORMS ===== */}
      <section className="max-w-6xl mx-auto px-6 py-14 md:py-20">
        <motion.h2 {...fade(0)} className="font-display font-bold tracking-tight text-2xl md:text-3xl text-ink">
          The ARPIS platforms
        </motion.h2>
        <motion.p {...fade(0.05)} className="mt-2 text-[14px] text-mute max-w-2xl leading-relaxed">
          Separate products with their own workflows and databases — sharing one
          engineering standard and one support team.
        </motion.p>

        <div className="mt-8 grid md:grid-cols-2 gap-5">
          {/* University card */}
          <motion.button
            {...fade(0.08)}
            onClick={() => onSelect('university')}
            className="text-left group doc-sheet rounded-2xl p-7 border border-line hover:border-[#9db8d8] transition-colors focus:outline-none focus-visible:ring-2"
            style={{ ['--tw-ring-color']: BLUE }}
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl grid place-items-center" style={{ background: BLUE }}>
                <GraduationCap size={23} className="text-white" strokeWidth={2} />
              </div>
              <span className="text-[10.5px] font-mono tracking-[0.16em] uppercase px-2.5 py-1 rounded-full border border-line text-mute">
                Universities · Colleges · Polytechnics
              </span>
            </div>
            <h3 className="mt-5 font-display text-2xl font-semibold text-ink tracking-tight">ARPIS University</h3>
            <p className="mt-2.5 text-[13.5px] text-mute leading-relaxed">
              Course results, departmental broadsheets, transcripts and GPA/CGPA
              processing — from legacy database import to signed official PDFs.
            </p>
            <ul className="mt-4 space-y-1.5 text-[12.5px] text-mute">
              {['Legacy .mdb import with staged verification',
                'Departmental broadsheets & university results sheets',
                'Grading, carry-overs and audit trails built in'].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <ChevronRight size={13} className="mt-0.5 shrink-0" style={{ color: BLUE }} /> {f}
                  </li>
                ))}
            </ul>
            <div className="mt-6 inline-flex items-center gap-2 text-[13.5px] font-semibold transition-transform group-hover:translate-x-0.5" style={{ color: BLUE }}>
              Enter ARPIS University <ArrowRight size={15} />
            </div>
          </motion.button>

          {/* Secondary card */}
          <motion.button
            {...fade(0.14)}
            onClick={() => onSelect('secondary')}
            className="relative text-left group doc-sheet rounded-2xl p-7 border border-line hover:border-[#dd8a8d] transition-colors focus:outline-none focus-visible:ring-2 overflow-hidden"
            style={{ ['--tw-ring-color']: RED }}
          >
            <span className="absolute top-5 right-5 text-[10px] font-bold tracking-[0.14em] uppercase text-white px-2.5 py-1 rounded-full" style={{ background: RED }}>
              New
            </span>
            <div className="w-12 h-12 rounded-xl grid place-items-center" style={{ background: RED }}>
              <School size={23} className="text-white" strokeWidth={2} />
            </div>
            <h3 className="mt-5 font-display text-2xl font-semibold text-ink tracking-tight">ARPIS Secondary</h3>
            <p className="mt-2.5 text-[13.5px] text-mute leading-relaxed">
              Termly results, class positions and printable report cards for
              Nigerian secondary schools — with a student portal.
            </p>
            <ul className="mt-4 space-y-1.5 text-[12.5px] text-mute">
              {['Configurable continuous assessment (CA1–CA3 + exam)',
                'WAEC A1–F9 grading and class positions',
                'Teacher → Exam Officer → publishing workflow'].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <ChevronRight size={13} className="mt-0.5 shrink-0" style={{ color: RED }} /> {f}
                  </li>
                ))}
            </ul>
            <div className="mt-6 inline-flex items-center gap-2 text-[13.5px] font-semibold transition-transform group-hover:translate-x-0.5" style={{ color: RED }}>
              Enter ARPIS Secondary <ArrowRight size={15} />
            </div>
          </motion.button>
        </div>
      </section>

      {/* ===== COMPANY STRIP ===== */}
      <section id="company" className="border-t border-line bg-white">
        <div className="max-w-6xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-8">
          <div>
            <h4 className="font-display text-lg font-semibold text-ink">Who we are</h4>
            <p className="mt-2 text-[13px] text-mute leading-relaxed">
              JasadPlus Services International Limited is an IT solutions company
              (RC 902237). ARPIS is our flagship records platform — trusted with
              institutional results data by design: one database per institution,
              staged imports and full audit trails.
            </p>
          </div>
          <div>
            <h4 className="font-display text-lg font-semibold text-ink">Safe by design</h4>
            <ul className="mt-2 space-y-1.5 text-[13px] text-mute">
              {['Every institution gets its own private database',
                'Two-factor sign-in for staff accounts',
                'Nightly backups with documented recovery'].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <ShieldCheck size={13} className="mt-0.5 shrink-0" style={{ color: BLUE }} /> {f}
                  </li>
                ))}
            </ul>
          </div>
          <div>
            <h4 className="font-display text-lg font-semibold text-ink">Talk to us</h4>
            <p className="mt-2 text-[13px] text-mute leading-relaxed">
              Ready to bring your institution onto ARPIS? Pick your platform above
              and register — or write to us and we will walk you through it.
            </p>
            <div className="mt-3 flex items-center gap-2 text-[13px] text-mute">
              <Globe2 size={14} style={{ color: BLUE }} /> jasadplus.com
              <Mail size={14} className="ml-3" style={{ color: BLUE }} /> info@jasadplus.com
            </div>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-line" style={{ background: BLUE_DEEP }}>
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-white/55">
          <img src={jpLogoWhite} alt={COMPANY} className="h-9 object-contain" />
          <div className="flex flex-wrap items-center gap-5 text-[12.5px]">
            <button onClick={() => onOpenDoc?.('privacy')} className="hover:text-white transition-colors">Privacy Policy</button>
            <button onClick={() => onOpenDoc?.('terms')} className="hover:text-white transition-colors">Terms of Service</button>
            <span className="text-[11px]">© {new Date().getFullYear()} {COMPANY}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
