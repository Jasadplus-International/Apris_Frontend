import { motion } from 'framer-motion';
import {
  LayoutDashboard, Users, Layers, CalendarRange, ClipboardEdit, ClipboardCheck,
  Award, UserCog, Settings2, LogOut, School, X, ChevronRight, Star, CalendarCheck,
  GraduationCap,
} from 'lucide-react';
import { useInstitution } from '../lib/useInstitution';
import { API as API_BASE } from '../lib/api';

// Secondary school menu. Items with soon: true ship with upcoming releases —
// shown but inert, so the shape of the product is visible before every page lands.
const STUDENT_MENU = { label: 'My School', items: [
  { id: 'portal', label: 'My Results', hint: 'Published reports', icon: Award },
]};

const MENU_GROUPS = [
  { label: 'Records', items: [
    { id: 'dashboard', label: 'Dashboard', hint: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Student Registry', hint: 'Enrolment records', icon: Users },
    { id: 'attendance', label: 'Attendance', hint: 'Daily register', icon: CalendarCheck },
  ]},
  { label: 'Academics', items: [
    { id: 'classes', label: 'Classes & Subjects', hint: 'Class arms & mapping', icon: Layers },
    { id: 'sessions', label: 'Sessions & Terms', hint: 'Academic calendar', icon: CalendarRange },
  ]},
  { label: 'Results', items: [
    { id: 'scores', label: 'Score Entry', hint: 'CA & exam marks', icon: ClipboardEdit },
    { id: 'conventions', label: 'Affective & Remarks', hint: 'Ratings & attendance', icon: Star, staffGate: true },
    { id: 'review', label: 'Review & Publishing', hint: 'Exam officer', icon: ClipboardCheck, officersOnly: true },
    { id: 'reportcards', label: 'Report Cards', hint: 'Publish & print', icon: Award, adminsOnly: true },
  ]},
  { label: 'Administration', items: [
    { id: 'promotion', label: 'Promotion', hint: 'End of session', icon: GraduationCap, adminsOnly: true },
    { id: 'staff', label: 'Staff & Teachers', hint: 'Records & reporting lines', icon: UserCog, adminsOnly: true },
    { id: 'settings', label: 'Settings', hint: 'Ranking & promotion', icon: Settings2, adminsOnly: true },
  ]},
];

const RED = '#c8282c';

export default function SecSidebar({ activePage, setActivePage, menuOpen, onCloseMenu, onSignOut }) {
  const inst = useInstitution();
  const myRole = (() => { try { return localStorage.getItem('arpis_role') || ''; } catch { return ''; } })();

  const nav = (id, disabled) => {
    if (disabled) return;
    setActivePage(id);
    onCloseMenu?.();
  };

  return (
    <aside className={`fixed md:static inset-y-0 left-0 z-50 w-[262px] shrink-0 bg-ink text-white flex flex-col h-screen
      transition-transform duration-200 md:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <button
        onClick={onCloseMenu}
        aria-label="Close menu"
        className="md:hidden absolute right-3 top-3 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
      >
        <X size={17} />
      </button>

      {/* Brand — the school, on the Secondary product */}
      <div className="px-6 pt-6 pb-4 border-b border-white/10 pr-10 md:pr-6">
        <div className="flex items-center gap-3">
          {inst?.logo_url ? (
            <img src={`${API_BASE}${inst.logo_url}`} alt="School logo" className="w-10 h-10 rounded-lg object-contain bg-white/95 p-0.5" />
          ) : (
            <div className="w-9 h-9 rounded-lg grid place-items-center" style={{ background: RED }}>
              <School size={17} strokeWidth={2} />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-display text-[16px] font-semibold tracking-tight leading-tight truncate">
              {inst?.display_name || 'ARPIS Secondary'}
            </div>
            <div className="text-[9.5px] tracking-[0.2em] text-white/45 mt-0.5 font-mono uppercase">ARPIS Secondary</div>
          </div>
        </div>
      </div>

      {/* Grouped nav */}
      <nav className="flex-1 px-3 pt-4 pb-2 space-y-4 overflow-y-auto">
        {(myRole === 'Student' || myRole === 'Parent') && [STUDENT_MENU].map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-1.5 text-[9.5px] font-mono tracking-[0.22em] uppercase text-white/30 select-none">
              {group.label}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => (
                <button key={item.id} onClick={() => nav(item.id)}
                  className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                    activePage === 'portal' ? 'text-white' : 'text-white/55 hover:text-white hover:bg-white/5'}`}>
                  {activePage === 'portal' && (
                    <motion.span layoutId="secnav-active" className="absolute inset-0 rounded-lg bg-white/10"
                      transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} />
                  )}
                  <item.icon size={17.5} strokeWidth={2} className="relative z-10 text-[#ff9ea2]" />
                  <span className="relative z-10 flex-1 min-w-0">
                    <span className="block text-[13.5px] font-medium leading-tight">{item.label}</span>
                    <span className="block text-[10.5px] leading-tight mt-px text-white/25">{item.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {myRole !== 'Student' && myRole !== 'Parent' && MENU_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-1.5 text-[9.5px] font-mono tracking-[0.22em] uppercase text-white/30 select-none">
              {group.label}
            </div>
            <div className="space-y-1">
              {group.items.filter((item) => (!item.officersOnly
                || ['ExamOfficer', 'SchoolAdmin'].includes(myRole))
                && (!item.adminsOnly || myRole === 'SchoolAdmin')
                && (!item.staffGate || myRole !== 'Student')).map((item) => {
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => nav(item.id, item.soon)}
                    disabled={item.soon}
                    title={item.soon ? 'Arriving in an upcoming release' : undefined}
                    className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                      item.soon ? 'opacity-40 cursor-not-allowed'
                      : active ? 'text-white' : 'text-white/55 hover:text-white hover:bg-white/5'}`}
                  >
                    {active && !item.soon && (
                      <motion.span
                        layoutId="secnav-active"
                        className="absolute inset-0 rounded-lg bg-white/10"
                        transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }}
                      />
                    )}
                    <item.icon size={17.5} strokeWidth={2} className={`relative z-10 transition-colors ${active && !item.soon ? 'text-[#ff9ea2]' : ''}`} />
                    <span className="relative z-10 flex-1 min-w-0">
                      <span className="block text-[13.5px] font-medium leading-tight">{item.label}</span>
                      <span className={`block text-[10.5px] leading-tight mt-px ${active ? 'text-white/45' : 'text-white/25'}`}>{item.hint}</span>
                    </span>
                    {item.soon && (
                      <span className="relative z-10 text-[8.5px] font-mono tracking-[0.14em] uppercase text-white/35 border border-white/15 rounded px-1.5 py-0.5">soon</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Role + sign out */}
      <div className="px-3 pb-3 space-y-1">
        {myRole !== 'Student' && myRole !== 'Parent' && (
          <div className="px-3 py-2 text-[11px] text-white/40 flex items-center gap-2">
            <ChevronRight size={12} className="text-white/25" />
            Signed in as <b className="text-white/60 font-medium">{myRole === 'SchoolAdmin' ? 'School Administrator' : myRole || 'staff'}</b>
          </div>
        )}
        <button
          onClick={() => {
            try {
              localStorage.removeItem('arpis_token');
              localStorage.removeItem('arpis_role');
              localStorage.removeItem('arpis_product');
            } catch { /* nothing stored */ }
            onCloseMenu?.();
            onSignOut?.();
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/55 hover:text-[#ff8f94] hover:bg-white/5 transition-colors"
        >
          <LogOut size={17} strokeWidth={2} />
          <span className="text-[13px] font-medium">Log out</span>
        </button>
      </div>

      <div className="px-5 pb-5 pt-3 border-t border-white/10 text-[10.5px] text-white/35 leading-relaxed">
        <div className="font-mono tracking-wide uppercase text-white/45">ARPIS SECONDARY</div>
        <div className="mt-2 text-white/40">A product of</div>
        <div className="text-white/55 font-medium">JasadPlus Services International</div>
      </div>
    </aside>
  );
}
