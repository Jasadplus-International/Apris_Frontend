import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ActionIcon } from '@mantine/core';
import { IconCompass, IconMenu2 } from '@tabler/icons-react';
import { EmptyState, Button } from '../components/ui';
import shell from '../components/AppShell.module.css';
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
import AuditLogPage from './pages/AuditLogPage';
import AgentStudioPage from './pages/AgentStudioPage';
import FeesPage from './pages/FeesPage';

/* Crash guard: a broken page must never blank the whole app */
class SecErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('secondary page error', info); }
  render() {
    if (this.state.error) {
      return (
        <div className={shell.errorWrap}>
          <div className={shell.errorCard}>
            <p className={shell.errorTitle}>This page hit an error</p>
            <pre className={shell.errorPre}>
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <p className={shell.errorHint}>The details are in the browser console (F12 → Console).</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- URL hash routing -------------------------------------------------------
// #/secondary/<pageId> mirrors activePage. Unknown ids map to the '_notfound'
// sentinel, whose render arm shows the Page not found pane; Student/Parent
// roles are always kept on the portal, hash included, garbage hashes too.
const SEC_PAGES = new Set([
  'dashboard', 'students', 'student-profile', 'staff', 'classes', 'sessions',
  'scores', 'conventions', 'review', 'reportcards', 'promotion', 'attendance',
  'settings', 'portal', 'audit', 'agents', 'fees',
]);

// hash -> page id, or null when the hash does not address this shell
// ('portal' is a real page; anything else unknown becomes '_notfound')
const PAGE_NOT_FOUND = '_notfound'; // deliberately not a SEC_PAGES id

function parseSecondaryHash(hash) {
  const segs = (hash || '').replace(/^#\/?/, '').split('/');
  if (segs[0] !== 'secondary') return null;
  const id = segs[1] || 'dashboard';
  return SEC_PAGES.has(id) ? id : PAGE_NOT_FOUND;
}

/**
 * ARPIS Secondary signed-in platform: school-branded sidebar, mobile drawer,
 * page state machine — mirrors the University shell at a Secondary scale.
 */
export default function SecondaryApp({ onSignOut }) {
  const [activePage, setActivePage] = useState(() => {
    // first mount derives the page from the URL hash; unknown ids -> '_notfound'
    let page = 'dashboard';
    const parsed = parseSecondaryHash(window.location.hash);
    if (parsed) page = parsed;
    try {
      if (['Student', 'Parent'].includes(localStorage.getItem('arpis_role'))) page = 'portal';
    } catch { /* no storage */ }
    return page;
  });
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

  // Hash mirror: written after render with replaceState — no hashchange fires,
  // so there is no loop. Students/Parents have the portal hash forced too.
  useEffect(() => {
    const h = `#/secondary/${isStudent ? 'portal' : activePage}`;
    if (window.location.hash !== h) history.replaceState(null, '', h);
  }, [activePage, isStudent]);

  // Back/forward and manual hash edits: sync the page from the hash, but only
  // when it genuinely differs — the forced portal is never fought back.
  useEffect(() => {
    const onHash = () => {
      const parsed = parseSecondaryHash(window.location.hash);
      if (parsed == null) return;
      if (isStudent) { // portal stays put; tidy the hash back to match
        if (window.location.hash !== '#/secondary/portal') history.replaceState(null, '', '#/secondary/portal');
        return;
      }
      // parseSecondaryHash already sent unknown ids to the '_notfound' sentinel
      if (parsed !== activePage) setActivePage(parsed);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [activePage, isStudent]);

  return (
    <div className={shell.shell}>
      {/* mobile top bar + drawer toggle */}
      <div className={shell.mobileBar}>
        <ActionIcon
          className={shell.mobileMenuButton}
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          variant="subtle"
          color="gray"
          size="md"
        >
          <IconMenu2 size={20} />
        </ActionIcon>
        <span className={shell.mobileBrand}>ARPIS Secondary</span>
      </div>
      {/* scrim behind the mobile drawer */}
      <button
        type="button"
        aria-label="Close menu"
        className={`${shell.scrim} ${menuOpen ? shell.scrimVisible : ''}`}
        onClick={() => setMenuOpen(false)}
        tabIndex={menuOpen ? 0 : -1}
      />

      <SecSidebar
        activePage={activePage}
        setActivePage={setActivePage}
        menuOpen={menuOpen}
        onCloseMenu={() => setMenuOpen(false)}
        onSignOut={onSignOut}
      />

      <main className={shell.main}>
        <div className={shell.content}>
          <SecErrorBoundary>
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
                {activePage === 'audit' && myRole === 'SchoolAdmin' && <AuditLogPage />}
                {activePage === 'agents' && myRole === 'SchoolAdmin' && <AgentStudioPage />}
                {activePage === 'fees' && myRole === 'SchoolAdmin' && <FeesPage />}
                {activePage === 'promotion' && <PromotionPage myRole={myRole} />}
                {activePage === 'attendance' && <AttendancePage myRole={myRole} />}
                {activePage === 'conventions' && <ConventionsPage myRole={myRole} />}
                {isStudent && <PortalPage />}
                {activePage === 'scores' && <ScoreEntryPage myRole={myRole} />}
                {activePage === 'review' && <ReviewPage myRole={myRole} />}
                {activePage === 'reportcards' && <ReportCardsPage myRole={myRole} />}
                {!isStudent && activePage === PAGE_NOT_FOUND && (
                  <EmptyState
                    icon={IconCompass}
                    title="Page not found"
                    hint="There is no secondary page at this address."
                    action={<Button onClick={() => setActivePage('dashboard')}>Back to home</Button>}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </SecErrorBoundary>
        </div>
      </main>
    </div>
  );
}
