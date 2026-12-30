import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ActionIcon, Modal as MModal } from '@mantine/core';
import { IconCompass, IconLock, IconMenu2 } from '@tabler/icons-react';
import { EmptyState, Button } from '../components/ui';
import { confirmLeaveUnsaved } from '../lib/unsaved';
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
import AccountPage, { ChangePasswordCard } from './pages/AccountPage';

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
  'settings', 'portal', 'audit', 'agents', 'fees', 'account',
]);

// Menu restrictions are also route restrictions: typing a page's address must
// not open a page the sidebar hides. The API re-checks every write, but the
// screen itself should refuse too.
const ADMIN_PAGES = new Set([
  'reportcards', 'promotion', 'staff', 'audit', 'fees', 'agents', 'settings',
]);
const OFFICER_PAGES = new Set(['review']);

function pageAllowed(id, role) {
  if (role === 'Student' || role === 'Parent') return id === 'portal' || id === 'account';
  if (!SEC_PAGES.has(id)) return false;
  if (ADMIN_PAGES.has(id)) return role === 'SchoolAdmin';
  if (OFFICER_PAGES.has(id)) return role === 'ExamOfficer' || role === 'SchoolAdmin';
  return true;
}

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
      // Students live in the portal — but their own account page is theirs too.
      if (['Student', 'Parent'].includes(localStorage.getItem('arpis_role'))
          && page !== 'account') page = 'portal';
    } catch { /* no storage */ }
    return page;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  // read synchronously: a route guard must not flash "denied" while a role
  // that is already in storage loads in an effect
  const [myRole, setMyRole] = useState(() => {
    try { return localStorage.getItem('arpis_role') || ''; } catch { return ''; }
  });
  const [profileStudent, setProfileStudent] = useState(null);
  const [mustChange, setMustChange] = useState(() => {
    try { return localStorage.getItem('arpis_must_change_password') === '1'; } catch { return false; }
  });
  const isStudent = myRole === 'Student' || myRole === 'Parent';

  useEffect(() => {
    try {
      // The initial state above already put a student on the portal; this only
      // keeps the role fresh (a re-render must not pull them off My account).
      setMyRole(localStorage.getItem('arpis_role') || '');
    } catch { /* no storage */ }
    const onExpired = () => onSignOut?.();
    window.addEventListener('arpis-session-expired', onExpired);
    return () => window.removeEventListener('arpis-session-expired', onExpired);
  }, [onSignOut]);

  // Every in-app move goes through here, so a dirty page asks before leaving.
  const goTo = useCallback((page) => {
    if (page === activePage) return;
    if (!confirmLeaveUnsaved()) return;
    setActivePage(page);
    setMenuOpen(false);
  }, [activePage]);

  const openProfile = useCallback((sid) => {
    if (!confirmLeaveUnsaved()) return;
    setProfileStudent(sid);
    setActivePage('student-profile');
  }, []);

  const attemptSignOut = useCallback(() => {
    if (!confirmLeaveUnsaved('You have unsaved changes. Sign out and discard them?')) return;
    try { localStorage.removeItem('arpis_must_change_password'); } catch { /* no storage */ }
    onSignOut?.();
  }, [onSignOut]);

  // Hash mirror: written after render with replaceState — no hashchange fires,
  // so there is no loop. Students/Parents have the portal hash forced too.
  useEffect(() => {
    // Students get the portal hash by default, but their account page is a
    // real address they can share/bookmark.
    const page = isStudent && activePage !== 'account' ? 'portal' : activePage;
    const h = `#/secondary/${page}`;
    if (window.location.hash !== h) history.replaceState(null, '', h);
  }, [activePage, isStudent]);

  // Back/forward and manual hash edits: sync the page from the hash, but only
  // when it genuinely differs — the forced portal is never fought back.
  useEffect(() => {
    const onHash = () => {
      const parsed = parseSecondaryHash(window.location.hash);
      if (parsed == null) return;
      if (isStudent) { // portal or the student's own account only
        const target = parsed === 'account' ? 'account' : 'portal';
        if (target !== activePage) {
          if (!confirmLeaveUnsaved()) {
            history.replaceState(null, '', `#/secondary/${activePage}`);
            return;
          }
          setActivePage(target);
        }
        if (window.location.hash !== `#/secondary/${target}`) {
          history.replaceState(null, '', `#/secondary/${target}`);
        }
        return;
      }
      // parseSecondaryHash already sent unknown ids to the '_notfound' sentinel
      if (parsed !== activePage) {
        if (!confirmLeaveUnsaved()) { // stay put; put the address back
          history.replaceState(null, '', `#/secondary/${activePage}`);
          return;
        }
        setActivePage(parsed);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [activePage, isStudent]);

  const allowed = pageAllowed(activePage, myRole);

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
        setActivePage={goTo}
        menuOpen={menuOpen}
        onCloseMenu={() => setMenuOpen(false)}
        onSignOut={attemptSignOut}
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
                {mustChange ? null : allowed ? (
                  <>
                    {activePage === 'dashboard' && !isStudent && <DashboardPage myRole={myRole} setActivePage={goTo} />}
                    {activePage === 'students' && !isStudent && <StudentsPage myRole={myRole} openProfile={openProfile} />}
                    {activePage === 'student-profile' && !isStudent && (
                      <StudentProfilePage studentId={profileStudent} myRole={myRole}
                        onBack={() => goTo('students')} />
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
                    {activePage === 'portal' && isStudent && <PortalPage />}
                    {activePage === 'scores' && <ScoreEntryPage myRole={myRole} />}
                    {activePage === 'review' && <ReviewPage myRole={myRole} />}
                    {activePage === 'reportcards' && <ReportCardsPage myRole={myRole} />}
                    {activePage === 'account' && <AccountPage myRole={myRole} />}
                    {!isStudent && activePage === PAGE_NOT_FOUND && (
                      <EmptyState
                        icon={IconCompass}
                        title="Page not found"
                        hint="There is no secondary page at this address."
                        action={<Button onClick={() => goTo('dashboard')}>Back to home</Button>}
                      />
                    )}
                  </>
                ) : activePage === PAGE_NOT_FOUND ? (
                  <EmptyState
                    icon={IconCompass}
                    title="Page not found"
                    hint="There is no secondary page at this address."
                    action={<Button onClick={() => goTo(isStudent ? 'portal' : 'dashboard')}>Back to home</Button>}
                  />
                ) : (
                  <EmptyState
                    icon={IconLock}
                    title="You do not have access to this page"
                    hint={activePage === PAGE_NOT_FOUND
                      ? 'There is no secondary page at this address.'
                      : 'This page is restricted to another role. Use the menu for the pages available to you.'}
                    action={<Button onClick={() => goTo(isStudent ? 'portal' : 'dashboard')}>Back to home</Button>}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </SecErrorBoundary>
        </div>
      </main>

      {/* First sign-in: a password change is required before the school data
          opens. The token carries the same requirement, so the API refuses
          everything else until it is done. */}
      <MModal
        opened={mustChange}
        onClose={() => {}}
        withCloseButton={false}
        closeOnClickOutside={false}
        closeOnEscape={false}
        centered
        radius="lg"
        size="32rem"
        title="Choose a new password"
      >
        <ChangePasswordCard
          forced
          onChanged={() => setMustChange(false)}
        />
      </MModal>
    </div>
  );
}
