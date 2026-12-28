import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ActionIcon, Tooltip, useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core';
import {
  IconLayoutDashboard, IconUsers, IconClipboardText, IconFileSpreadsheet,
  IconFileText, IconBuilding, IconUserPlus, IconBook, IconDatabase,
  IconHome, IconLogout, IconSelector, IconShieldCheck, IconUserCog,
  IconRepeat, IconLifebuoy, IconUserCircle, IconX, IconMoon, IconSun,
} from '@tabler/icons-react';
import { useInstitution, useInstitutionVersion, refreshInstitution } from '../lib/useInstitution';
import { API, authFetch } from '../lib/api';
import classes from './Sidebar.module.css';

// Menus grouped by category — the labels double as plain-language descriptions
// of what each cluster is for.
const MENU_GROUPS = [
  { label: 'Records', items: [
      { id: 'dashboard', label: 'Dashboard', hint: 'Overview', icon: IconLayoutDashboard },
      { id: 'students', label: 'Student Registry', hint: 'Enrolment records', icon: IconUsers },
      { id: 'registration', label: 'Registration', hint: 'Course registration', icon: IconUserPlus },
      { id: 'carryovers', label: 'Carry-overs', hint: 'Repeat tracking', icon: IconRepeat },
      { id: 'results', label: 'Result Entry', hint: 'Scores & grades', icon: IconClipboardText },
  ]},
  { label: 'Reports', items: [
      { id: 'broadsheet', label: 'BroadSheet Mgr', hint: 'Official reports', icon: IconFileSpreadsheet },
      { id: 'transcript', label: 'Transcripts', hint: 'Per student', icon: IconFileText },
  ]},
  { label: 'Setup', items: [
      { id: 'departments', label: 'Departments', hint: 'Configure', icon: IconBuilding },
      { id: 'courses', label: 'Courses', hint: 'Catalogue', icon: IconBook },
      { id: 'institution', label: 'Institution', hint: 'Workbook / .mdb import', icon: IconDatabase },
  ]},
];

// lowercase — role checks below compare case-insensitively, so 'Admin'/'ADMIN'
// casing on the token can never hide or show a menu wrongly
const MANAGE_ROLES = ['admin', 'developer'];
const ADMIN_GROUP = { label: 'Administration', items: [
  { id: 'users', label: 'User accounts', hint: 'Staff access', icon: IconUserCog },
]};
const OPERATOR_GROUP = { label: 'Platform', items: [
  { id: 'approvals', label: 'Approvals', hint: 'New institutions', icon: IconShieldCheck },
]};
const SUPPORT_GROUP = { label: 'Support', items: [
  { id: 'help', label: 'Help guide', hint: 'How to use ARPIS', icon: IconLifebuoy },
  { id: 'account', label: 'My account', hint: 'Password & two-factor', icon: IconUserCircle },
]};

export default function Sidebar({ setActivePage, activePage, onSignOut, onHome, menuOpen, onCloseMenu }) {
  const inst = useInstitution();
  useInstitutionVersion(); // re-render on institution change
  const computedScheme = useComputedColorScheme('light');
  const { setColorScheme } = useMantineColorScheme();
  const isDark = computedScheme === 'dark';

  const isSuperAdmin = (() => {
    try { return (localStorage.getItem('arpis_role') || '').toLowerCase() === 'superadmin'; } catch { return false; }
  })();
  const myRole = (() => {
    try { return (localStorage.getItem('arpis_role') || '').toLowerCase(); } catch { return ''; }
  })();

  // compose the groups for this role
  const groups = MENU_GROUPS
    .concat(MANAGE_ROLES.includes(myRole) ? [ADMIN_GROUP] : [])
    .concat(isSuperAdmin ? [OPERATOR_GROUP] : [])
    .concat([SUPPORT_GROUP]);

  const nav = (id) => {
    setActivePage(id);
    onCloseMenu?.();
  };

  // The brand and "Home page" leave the console for the public product page.
  // (Previously they set activePage="landing", which is not a console page and
  // fell through to the "Page not found" pane.)
  const goHome = () => {
    onCloseMenu?.();
    if (onHome) onHome();
    else nav('landing');
  };

  const [profiles, setProfiles] = useState([]);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return undefined; // university accounts: never fetch the platform roster
    const load = () =>
      authFetch(`${API}/api/database/profiles`)
        .then((r) => (r.ok ? r.json() : []))
        // the university console runs against university databases — a secondary
        // school profile stays out of the switcher (its approval stays in Approvals)
        .then((all) => setProfiles((all || []).filter((p) => p.product !== 'secondary')))
        .catch(() => {});
    load();
    const off = () => load();
    window.addEventListener('arpis-institution-changed', off);
    return () => window.removeEventListener('arpis-institution-changed', off);
  }, [isSuperAdmin]);

  const switchInstitution = async (code) => {
    if (!code || code === inst.code || switching) return;
    setSwitching(true);
    try {
      const r = await authFetch(`${API}/api/database/active`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (r.ok) {
        refreshInstitution(); // every page re-reads the new profile
        nav('dashboard');
      }
    } finally {
      setSwitching(false);
    }
  };

  return (
    <aside
      className={`${classes.sidebar} ${menuOpen ? '' : classes.closed}`}
      aria-label="Main navigation"
    >
      <ActionIcon
        className={classes.closeButton}
        onClick={onCloseMenu}
        aria-label="Close menu"
        variant="subtle"
        color="gray"
        size="md"
      >
        <IconX size={17} />
      </ActionIcon>

      {/* Brand */}
      <div className={classes.brand}>
        <button
          type="button"
          onClick={goHome}
          title="Back to the home page"
          className={classes.brandButton}
        >
          {inst.logo_src ? (
            <img src={inst.logo_src} alt="Institution logo" className={classes.logo} />
          ) : (
            <span className={classes.logoFallback} aria-hidden="true">A</span>
          )}
          <span className={classes.brandText}>
            <span className={classes.brandName}>{inst.display_name || 'ARPIS'}</span>
            <span className={classes.brandSub}>ARPIS by JasadPlus</span>
          </span>
        </button>

        {/* Platform switcher — SUPERADMIN only; universities never see other institutions */}
        {isSuperAdmin && profiles.length > 1 && (
          <div className={classes.switcher}>
            <select
              value={inst.code || profiles.find((p) => p.active)?.code || ''}
              onChange={(e) => switchInstitution(e.target.value)}
              disabled={switching}
              aria-label="Switch institution"
              className={classes.switcherSelect}
            >
              {profiles.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.display_name}{p.active ? '  ✓' : ''}
                </option>
              ))}
            </select>
            <IconSelector size={14} className={classes.switcherIcon} />
          </div>
        )}
      </div>

      {/* Grouped nav */}
      <nav className={classes.nav}>
        {groups.map((group) => (
          <div key={group.label}>
            <div className={classes.groupLabel}>{group.label}</div>
            <div className={classes.groupItems}>
              {group.items.map((item) => {
                const active = activePage === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => nav(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`${classes.item} ${active ? classes.itemActive : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className={classes.activePill}
                        transition={{ type: 'spring', bounce: 0.18, duration: 0.42 }}
                      />
                    )}
                    <Icon size={17.5} stroke={2} className={classes.itemIcon} />
                    <span className={classes.itemBody}>
                      <span className={classes.itemLabel}>{item.label}</span>
                      <span className={classes.itemHint}>{item.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Home / Log out */}
      <div className={classes.footerNav}>
        <button type="button" onClick={goHome} className={classes.utilityItem}>
          <IconHome size={17} stroke={2} />
          <span>Home page</span>
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem('arpis_token');
              localStorage.removeItem('arpis_role');
            } catch { /* no storage */ }
            onCloseMenu?.();
            onSignOut?.();
          }}
          className={`${classes.utilityItem} ${classes.danger}`}
        >
          <IconLogout size={17} stroke={2} />
          <span>Log out</span>
        </button>
      </div>

      {/* Footer */}
      <div className={classes.footer}>
        <div className={classes.footerThemeRow}>
          <span className={classes.footerCaps}>{inst.caps_name || 'ARPIS'}</span>
          <Tooltip label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} position="right">
            <ActionIcon
              className={classes.themeToggle}
              size="sm"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
            >
              {isDark ? <IconSun size={14} /> : <IconMoon size={14} />}
            </ActionIcon>
          </Tooltip>
        </div>
        <div>ARPIS is a product of</div>
        <div><strong>JasadPlus Services International</strong></div>
      </div>
    </aside>
  );
}
