import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import SecSidebar from './SecSidebar';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import ScoreEntryPage from './pages/ScoreEntryPage';
import ReviewPage from './pages/ReviewPage';
import ReportCardsPage from './pages/ReportCardsPage';
import ConventionsPage from './pages/ConventionsPage';
import StudentProfilePage from './pages/StudentProfilePage';
import StaffDirectoryPage from './pages/StaffPage';
import ClassesPage from './pages/ClassesPage';
import SessionsPage from './pages/SessionsPage';
import SettingsPage from './pages/SettingsPage';
import PromotionPage from './pages/PromotionPage';
import AttendancePage from './pages/AttendancePage';
import PortalPage from './pages/PortalPage';

/* Crash guard: a broken page must never blank the whole app */
class SecErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('secondary page error', info); }
  render() {
    if (this.state.error) {
      return (
        <div className="p-10 max-w-3xl">
          <div className="doc-sheet rounded-xl p-8">
            <p className="font-display text-xl font-semibold text-seal mb-3">This page hit an error</p>
            <pre className="text-[12px] font-mono text-ink whitespace-pre-wrap border border-line rounded-lg p-4 bg-[#fafbfd]">
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <p className="text-[12px] text-mute mt-4">The details are in the browser console (F12 → Console).</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * ARPIS Secondary signed-in platform: school-branded sidebar, mobile drawer,
 * page state machine — mirrors the University shell at a Secondary scale.
 */
export default function SecondaryApp({ onSignOut }) {
  const [activePage, setActivePage] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [myRole, setMyRole] = useState('');
  const [profileStudent, setProfileStudent] = useState(null);
  const isStudent = myRole === 'Student' || myRole === 'Parent';

  useEffect(() => {
    try {
      setMyRole(localStorage.getItem('arpis_role') || '');
      if (['Student', 'Parent'].includes(localStorage.getItem('arpis_role'))) setActivePage('portal');
    } catch { /* no storage */ }
    const onExpired = () => onSignOut?.();
    window.addEventListener('arpis-session-expired', onExpired);
    return () => window.removeEventListener('arpis-session-expired', onExpired);
  }, [onSignOut]);

  return (
    <div className="flex h-screen bg-paper font-sans">
      {/* mobile top bar + drawer toggle */}
      <div className="md:hidden fixed top-0 inset-x-0 z-40 bg-ink text-white h-12 flex items-center px-4 gap-3 shadow-lg">
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          className="p-1.5 rounded-lg hover:bg-white/10"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <span className="font-display font-semibold tracking-tight text-[15px]">ARPIS Secondary</span>
      </div>
      {/* scrim behind the mobile drawer */}
      <div
        className={`md:hidden fixed inset-0 bg-black/50 z-40 transition-opacity ${menuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setMenuOpen(false)}
      />

      <SecSidebar
        activePage={activePage}
        setActivePage={setActivePage}
        menuOpen={menuOpen}
        onCloseMenu={() => setMenuOpen(false)}
        onSignOut={onSignOut}
      />

      <main className="flex-1 overflow-y-auto pt-12 md:pt-0">
        <div className="p-4 sm:p-6 xl:p-10 max-w-[1400px] mx-auto min-h-full">
          <SecErrorBoundary>
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                {activePage === 'dashboard' && !isStudent && <DashboardPage myRole={myRole} setActivePage={setActivePage} />}
                {activePage === 'students' && !isStudent && <StudentsPage myRole={myRole} openProfile={(sid) => { setProfileStudent(sid); setActivePage('student-profile'); }} />
                }
                {activePage === 'student-profile' && !isStudent && (
                  <StudentProfilePage studentId={profileStudent} myRole={myRole}
                    onBack={() => setActivePage('students')} />
                )}
                {activePage === 'staff' && !isStudent && (
                  <StaffDirectoryPage myRole={myRole} />
                )}
                {activePage === 'classes' && <ClassesPage myRole={myRole} />}
                {activePage === 'sessions' && <SessionsPage myRole={myRole} />}
                {activePage === 'settings' && <SettingsPage myRole={myRole} />}
                {activePage === 'promotion' && <PromotionPage myRole={myRole} />}
                {activePage === 'attendance' && <AttendancePage myRole={myRole} />}
                {activePage === 'conventions' && <ConventionsPage myRole={myRole} />}
                {isStudent && <PortalPage />}
                {activePage === 'scores' && <ScoreEntryPage myRole={myRole} />}
                {activePage === 'review' && <ReviewPage myRole={myRole} />}
                {activePage === 'reportcards' && <ReportCardsPage myRole={myRole} />}
              </motion.div>
            </AnimatePresence>
          </SecErrorBoundary>
        </div>
      </main>
    </div>
  );
}
