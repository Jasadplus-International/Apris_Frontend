import { useEffect, useState, Component } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ActionIcon } from '@mantine/core';
import { IconCompass, IconMenu2 } from '@tabler/icons-react';
import { EmptyState, Button } from './components/ui';
import shell from './components/AppShell.module.css';
import Sidebar from './components/Sidebar';
import DashboardHome from './pages/DashboardHome';
import StudentRegistry from './pages/StudentRegistry';
import BroadSheetManager from './pages/BroadSheetManager';
import ResultEntry from './pages/ResultEntry';
import CarryOvers from './pages/CarryOvers';
import StudentTranscript from './pages/StudentTranscript';
import StudentSessionSlip from './pages/StudentSessionSlip';
import DepartmentManager from './pages/DepartmentManager';
import CourseManager from './pages/CourseManager';
import CourseRegistration from './pages/CourseRegistration';
import InstitutionSetup from './pages/InstitutionSetup';
import Landing from './pages/Landing';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsPage from './pages/TermsPage';
import SignIn from './pages/SignIn';
import RegisterInstitution from './pages/RegisterInstitution';
import Approvals from './pages/Approvals';
import UsersManager from './pages/UsersManager';
import Account from './pages/Account';
import ResetPassword from './pages/ResetPassword';
import HelpGuide from './pages/HelpGuide';
import Hub from './pages/Hub';
import PlatformSecondary from './pages/PlatformSecondary';
import SchoolEnquiry from './pages/SchoolEnquiry';
import SecondaryApp from './secondary/SecondaryApp';
import { useIdleLogout, isSessionStale, touchSession, clearSession } from './lib/session';
import { useInstitutionVersion, refreshInstitution } from './lib/useInstitution';
import { API, authFetch } from './lib/api';

// First-visit guidance: a per-page one-time pointer into the Help guide.
// This is also how new features announce themselves as they ship.
const FEATURE_TIPS = {
  students: 'the Student Registry holds every enrolment record',
  registration: 'Registration bulk-enrols a level for a session',
  results: 'Result Entry grades marks as you type and audits every change',
  carryovers: 'the Carry-overs page tracks failed courses and re-sits',
  broadsheet: 'the BroadSheet Manager generates the official report bundle',
  transcript: 'Transcripts give per-student records and PDF documents',
  users: 'User accounts manages staff logins and your two-factor sign-in',
  institution: 'the Institution page imports your records (workbook or legacy database)',
  approvals: 'Approvals is where new institution signups go live',
};
const SEEN_KEY = 'arpis_seen_pages'; // per-browser, safe to lose

// Pages the console switch below renders — anything else hits the fallback pane
const KNOWN_PAGES = new Set([
  'dashboard', 'students', 'results', 'carryovers', 'broadsheet', 'departments',
  'courses', 'registration', 'institution', 'approvals', 'users', 'help',
  'transcript', 'session-slip', 'account',
]);

// --- URL hash routing -------------------------------------------------------
// The hash mirrors the state machines so deep links, refresh and browser
// back/forward work; the machines stay authoritative (the hash is written
// after render by assigning location.hash, and a hashchange listener syncs
// back — its guard skips when the parsed target already matches the state).
const PUBLIC_VIEW_HASHES = new Set([
  'landing', 'signin', 'register', 'secondary-entry', 'signin-secondary',
  'register-school', 'privacy', 'terms',
]);

// hash -> state target; unknown hashes fall back to the hub
export function parseHash(hash) {
  const segs = (hash || '').replace(/^#\/?/, '').split('/');
  if (!segs[0]) return { view: 'hub' };
  if (segs[0] === 'app') return { view: 'app', activePage: segs[1] || 'dashboard' };
  if (segs[0] === 'secondary') return { view: 'secondary-app' }; // page id lives in the secondary shell
  // the emailed reset link — deep-linkable and public; a missing/garbled token
  // still opens the page, which asks the backend and relays its verdict
  if (segs[0] === 'reset') return { view: 'reset', token: segs[1] || '' };
  if (segs.length === 1 && PUBLIC_VIEW_HASHES.has(segs[0])) return { view: segs[0] };
  return { view: 'hub' };
}

// current state -> its hash ('secondary-app' is mirrored by SecondaryApp itself;
// the reset view carries its token so a copied URL reopens the same link)
export function hashFor(view, activePage, resetToken = '') {
  if (view === 'app') return `#/app/${activePage}`;
  if (view === 'reset') return resetToken ? `#/reset/${resetToken}` : '#/reset';
  if (view === 'hub') return '#/';
  return `#/${view}`;
}

// first mount only: a deep link into a signed-in shell honours the hash when a
// token is stored, and stays public (hub) when there is no session at all
export function bootTarget() {
  const parsed = parseHash(window.location.hash);
  if (parsed.view === 'app' || parsed.view === 'secondary-app') {
    let token = null;
    try { token = localStorage.getItem('arpis_token'); } catch {}
    if (!token) return { view: 'hub' };
  }
  return parsed;
}

function seenPages() {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { return []; }
}
function markPageSeen(page) {
  try {
    const seen = seenPages();
    if (!seen.includes(page)) {
      seen.push(page);
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    }
  } catch {}
}

/* Crash guard: a broken page must never blank the whole app */
class ErrorBoundary extends Component {
  state = { error: null, info: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { this.setState({ info }); }
  render() {
    if (this.state.error) {
      return (
        <div className={shell.errorWrap}>
          <div className={shell.errorCard}>
            <p className={shell.errorTitle}>This page hit an error</p>
            <pre className={shell.errorPre}>
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <pre className={shell.errorStack}>
              {String(this.state.info?.componentStack || '')}
            </pre>
            <p className={shell.errorHint}>The error is also in the browser console (F12 → Console). Copy it to fix precisely.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  // The public front door is the JasadPlus hub with one entry page per
  // product: 'landing' = ARPIS University, 'secondary-entry' = ARPIS Secondary.
  // Initial state derives from the URL hash so refresh lands where you were.
  const [view, setView] = useState(() => bootTarget().view);
  const [activePage, setActivePage] = useState(() => bootTarget().activePage || 'dashboard');
  // the token inside a #/reset/<token> link, kept so the hash mirror can rewrite it
  const [resetToken, setResetToken] = useState(() => bootTarget().resetToken || '');
  const [slipData, setSlipData] = useState({ studentId: '', sessionId: '' });
  // where a Privacy/Terms page was opened from, so Back returns there
  const [docReturn, setDocReturn] = useState('hub');
  // shared-computer safety: a session left idle past the limit is ended
  useIdleLogout();
  const instVersion = useInstitutionVersion(); // pages remount when the university changes
  const [menuOpen, setMenuOpen] = useState(false); // mobile drawer
  // pages whose first-visit guide pointer has been dismissed — localStorage is
  // the store, this local copy re-renders the banner the moment one is dismissed
  const [seen, setSeen] = useState(() => seenPages());
  const [me, setMe] = useState(() => {
    // role + username, refreshed on every sign-in / restore
    let role = '';
    let username = '';
    try {
      role = localStorage.getItem('arpis_role') || '';
      const tok = localStorage.getItem('arpis_token');
      if (tok) {
        const payload = JSON.parse(atob(tok.split('.')[1]));
        username = payload.sub || '';
      }
    } catch {}
    return { role, username };
  });

  // Dashboard workflow shortcuts navigate via custom event
  useEffect(() => {
    const off = (e) => setActivePage(e.detail);
    const onExpired = () => { setSlipData({ studentId: '', sessionId: '' }); setView('hub'); setActivePage('dashboard'); };
    window.addEventListener('arpis-navigate', off);
    window.addEventListener('arpis-session-expired', onExpired);
    return () => {
      window.removeEventListener('arpis-navigate', off);
      window.removeEventListener('arpis-session-expired', onExpired);
    };
  }, []);

  // Session restore: a saved token resumes straight into the platform, with
  // the server re-locked to the university that owns the account.
  useEffect(() => {
    const boot = async () => {
      let token = null;
      try { token = localStorage.getItem('arpis_token'); } catch {}
      if (!token) return; // no session — stay on the public hub
      // the browser may have been closed for hours: a stale session must not
      // come back on a shared machine
      if (isSessionStale()) {
        clearSession();
        setView('hub');
        setActivePage('dashboard');
        return;
      }
      let product = 'university';
      try { product = localStorage.getItem('arpis_product') === 'secondary' ? 'secondary' : 'university'; } catch {}
      try {
        const r = await authFetch(`${API}/api/auth/me`);
        if (!r.ok) { // expired/invalid — drop the stale session, back to the hub
          try { localStorage.removeItem('arpis_token'); localStorage.removeItem('arpis_role'); localStorage.removeItem('arpis_product'); } catch {}
          setView('hub');
          setActivePage('dashboard');
          return;
        }
        const userData = await r.json();
        try {
          localStorage.setItem('arpis_role', userData.role || '');
          if (userData.must_change_password) localStorage.setItem('arpis_must_change_password', '1');
          else localStorage.removeItem('arpis_must_change_password');
        } catch {}
        touchSession(); // the restored session starts its idle clock now
        setMe({ role: userData.role || '', username: userData.username || '' });
        // a secondary token (or a #/secondary/… deep link) opens the secondary shell;
        // a #/app/… deep link with a university token opens the console at that page
        const wantsSecondary = product === 'secondary' || parseHash(window.location.hash).view === 'secondary-app';
        if (wantsSecondary) {
          await refreshInstitution();
          setView('secondary-app');
          return;
        }
        await refreshInstitution();
        setView('app'); // university platform (operator token — the console's default instance stands)
      } catch { /* backend down — the hub stays until signed in */ }
    };
    boot();
  }, []);

  // Hash mirror: written after render by assigning location.hash — that
  // pushes a history entry (so Back/Forward traverse in-app pages) and fires
  // hashchange; the listener parses the hash, sees the target already matches
  // this state and sets nothing, so the mirror never loops.
  useEffect(() => {
    if (view === 'secondary-app') return; // SecondaryApp mirrors its own page id
    const h = hashFor(view, activePage, resetToken);
    if (window.location.hash !== h) window.location.hash = h;
  }, [view, activePage, resetToken]);

  // Back/forward and manual hash edits: sync state from the hash, but only
  // when the parsed target genuinely differs from the current state.
  useEffect(() => {
    const onHash = () => {
      const parsed = parseHash(window.location.hash);
      if (parsed.view === 'app' || parsed.view === 'secondary-app') {
        let token = null;
        try { token = localStorage.getItem('arpis_token'); } catch {}
        if (!token) { // no session — keep the shell we were in
          history.replaceState(null, '', hashFor(view, activePage));
          return;
        }
        if (parsed.view === 'app') {
          // a secondary session never enters the university console (boot()
          // forces the secondary shell on product precedence) — keep it there
          let product = 'university';
          try { product = localStorage.getItem('arpis_product') === 'secondary' ? 'secondary' : 'university'; } catch {}
          if (product === 'secondary') {
            if (view !== 'secondary-app') setView('secondary-app');
            return;
          }
          if (view !== 'app' || parsed.activePage !== activePage) {
            setView('app');
            setActivePage(parsed.activePage);
          }
        } else if (view !== 'secondary-app') {
          setView('secondary-app');
        }
        return;
      }
      if (parsed.view !== view || (parsed.view === 'reset' && parsed.token !== resetToken)) {
        setView(parsed.view);
        if (parsed.view === 'reset') setResetToken(parsed.token || '');
        if (parsed.view === 'hub') setActivePage('dashboard');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [view, activePage, resetToken]);

  // privacy / terms live purely on `view` (openDoc resets activePage); Back
  // returns to the page the document was opened from — the secondary product
  // page, the landing page, or the hub — not always the hub.
  if (view === 'privacy' || view === 'terms') {
    const origin = docReturn && docReturn !== 'privacy' && docReturn !== 'terms' ? docReturn : 'hub';
    const back = () => {
      setView(origin);
      if (origin === 'hub') setActivePage('dashboard');
    };
    if (view === 'terms') {
      return <TermsPage onBack={back} />;
    }
    return <PrivacyPolicy onBack={back} />;
  }

  const openDoc = (doc) => { setDocReturn(view); setView(doc); setActivePage('dashboard'); };

  if (view === 'hub') {
    return (
      <Hub
        onSelect={(product) => { setActivePage('dashboard'); setView(product === 'secondary' ? 'secondary-entry' : 'landing'); }}
        onOpenDoc={openDoc}
      />
    );
  }

  if (view === 'secondary-entry') {
    return (
      <PlatformSecondary
        onSignIn={() => setView('signin-secondary')}
        onRegister={() => setView('register-school')}
        onOpenDoc={openDoc}
        onBack={() => setView('hub')}
      />
    );
  }

  if (view === 'signin-secondary') {
    return (
      <SignIn
        product="secondary"
        onSignedIn={() => setView('secondary-app')}
        onBack={() => setView('secondary-entry')}
      />
    );
  }

  if (view === 'register-school') {
    return (
      <SchoolEnquiry
        onDone={() => setView('secondary-entry')}
        onBack={() => setView('secondary-entry')}
        onOpenDoc={openDoc}
      />
    );
  }

  // the emailed reset link — a hub-style public view, no session required
  if (view === 'reset') {
    return (
      <ResetPassword
        token={resetToken}
        onDone={() => { setView('signin'); setActivePage('dashboard'); }}
        onBack={() => { setView('hub'); setActivePage('dashboard'); }}
      />
    );
  }

  if (view === 'secondary-app') {
    const onSignOut = () => {
      try {
        localStorage.removeItem('arpis_token');
        localStorage.removeItem('arpis_role');
        localStorage.removeItem('arpis_product');
        localStorage.removeItem('arpis_must_change_password');
      } catch {}
      setView('hub');
    };
    return <SecondaryApp onSignOut={onSignOut} />;
  }

  if (view === 'landing') {
    return (
      <Landing
        onEnter={() => { setView('signin'); setActivePage('dashboard'); }}
        onOpenDoc={openDoc}
        onBack={() => setView('hub')}
      />
    );
  }

  if (view === 'signin') {
    return (
      <SignIn
        onSignedIn={(data) => {
          let username = ''; let role = '';
          try {
            role = localStorage.getItem('arpis_role') || '';
            username = JSON.parse(atob((localStorage.getItem('arpis_token') || '.').split('.')[1])).sub || '';
          } catch {}
          setMe({ role, username });
          // brand-new accounts go through the guide before touching records
          setView('app'); setActivePage(data?.first_login ? 'help' : 'dashboard');
        }}
        onBack={() => { setView('landing'); setActivePage('dashboard'); }}
        onRegister={() => setView('register')}
      />
    );
  }

  if (view === 'register') {
    return (
      <RegisterInstitution
        onDone={() => setView('signin')}
        onBack={() => setView('signin')}
        onOpenDoc={openDoc}
      />
    );
  }

  return (
    <div className={shell.shell}>
      {/* mobile top bar with the drawer toggle */}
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
        <span className={shell.mobileBrand}>ARPIS</span>
        <span className={shell.mobileSub}>by JasadPlus</span>
      </div>
      {/* scrim behind the mobile drawer */}
      <button
        type="button"
        aria-label="Close menu"
        className={`${shell.scrim} ${menuOpen ? shell.scrimVisible : ''}`}
        onClick={() => setMenuOpen(false)}
        tabIndex={menuOpen ? 0 : -1}
      />
      <Sidebar
        setActivePage={setActivePage}
        activePage={activePage}
        onHome={() => { setSlipData({ studentId: '', sessionId: '' }); setView('landing'); }}
        menuOpen={menuOpen}
        onCloseMenu={() => setMenuOpen(false)}
        onSignOut={() => { setSlipData({ studentId: '', sessionId: '' }); setView('signin'); setActivePage('dashboard'); }}
      />

      <main className={shell.main}>
        <div className={shell.content}>
          {/* First time on a page? Point to the Help guide, once per page */}
          {FEATURE_TIPS[activePage] && !seen.includes(activePage) && (
            <div className={shell.tip}>
              <span>
                <b>New to you:</b> {FEATURE_TIPS[activePage]} — the Help guide walks you through it.
              </span>
              <span className={shell.tipActions}>
                <Button
                  size="xs"
                  onClick={() => { markPageSeen(activePage); setSeen(seenPages()); setActivePage('help'); }}
                >Open guide</Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => { markPageSeen(activePage); setSeen(seenPages()); }}
                >Got it</Button>
              </span>
            </div>
          )}
          <ErrorBoundary>
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage + (slipData.sessionId || '') + String(instVersion)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {activePage === 'dashboard' && <DashboardHome />}
              {activePage === 'students' && <StudentRegistry />}
              {activePage === 'results' && <ResultEntry />}
              {activePage === 'carryovers' && <CarryOvers />}
              {activePage === 'broadsheet' && <BroadSheetManager />}
              {activePage === 'departments' && <DepartmentManager />}
              {activePage === 'courses' && <CourseManager />}
              {activePage === 'registration' && <CourseRegistration />}
              {activePage === 'institution' && <InstitutionSetup />}
              {activePage === 'approvals' && <Approvals />}
              {activePage === 'users' && (
                <UsersManager myRole={me.role} myUsername={me.username} />
              )}
              {activePage === 'account' && (
                <Account myRole={me.role} myUsername={me.username} />
              )}
              {activePage === 'help' && <HelpGuide myRole={me.role} onDone={() => setActivePage('dashboard')} />}
              {activePage === 'transcript' && (
                <StudentTranscript
                  setSlipData={setSlipData}
                  setActivePage={setActivePage}
                />
              )}
              {activePage === 'session-slip' && (
                <StudentSessionSlip
                  studentId={slipData.studentId}
                  sessionId={slipData.sessionId}
                  onBack={() => setActivePage('transcript')}
                />
              )}
              {!KNOWN_PAGES.has(activePage) && (
                <EmptyState
                  icon={IconCompass}
                  title="Page not found"
                  hint={`There is no console page called "${activePage}".`}
                  action={
                    <Button onClick={() => setActivePage('dashboard')}>Back to dashboard</Button>
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}

export default App;
