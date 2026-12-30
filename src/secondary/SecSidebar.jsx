import { motion } from 'motion/react';
import {
  ActionIcon, Tooltip, useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core';
import {
  IconLayoutDashboard, IconUsers, IconStack2, IconCalendarEvent, IconClipboardText,
  IconClipboardCheck, IconAward, IconUserCog, IconAdjustments, IconLogout, IconSchool,
  IconX, IconStar, IconCalendarCheck, IconUserCircle,
  IconMoon, IconSun, IconHistory, IconRobot, IconCash,
} from '@tabler/icons-react';
import { useInstitution } from '../lib/useInstitution';
import classes from '../components/Sidebar.module.css';

// Secondary school menu. Items with soon: true ship with upcoming releases —
// shown but inert, so the shape of the product is visible before every page lands.
const STUDENT_MENU = { label: 'My School', items: [
  { id: 'portal', label: 'My Results', hint: 'Published reports', icon: IconAward },
  { id: 'account', label: 'My account', hint: 'Password', icon: IconUserCircle },
]};

const MENU_GROUPS = [
  { label: 'Records', items: [
    { id: 'dashboard', label: 'Dashboard', hint: 'Overview', icon: IconLayoutDashboard },
    { id: 'students', label: 'Student Registry', hint: 'Enrolment records', icon: IconUsers },
    { id: 'attendance', label: 'Attendance', hint: 'Daily register', icon: IconCalendarCheck },
  ]},
  { label: 'Academics', items: [
    { id: 'classes', label: 'Classes & Subjects', hint: 'Class arms & mapping', icon: IconStack2 },
    { id: 'sessions', label: 'Sessions & Terms', hint: 'Academic calendar', icon: IconCalendarEvent },
  ]},
  { label: 'Results', items: [
    { id: 'scores', label: 'Score Entry', hint: 'CA & exam marks', icon: IconClipboardText },
    { id: 'conventions', label: 'Affective & Remarks', hint: 'Ratings & attendance', icon: IconStar, staffGate: true },
    { id: 'review', label: 'Review & Publishing', hint: 'Exam officer', icon: IconClipboardCheck, officersOnly: true },
    { id: 'reportcards', label: 'Report Cards', hint: 'Publish & print', icon: IconAward, adminsOnly: true },
  ]},
  { label: 'Administration', items: [
    { id: 'promotion', label: 'Promotion', hint: 'End of session', icon: IconSchool, adminsOnly: true },
    { id: 'staff', label: 'Staff & Teachers', hint: 'Records & reporting lines', icon: IconUserCog, adminsOnly: true },
    { id: 'audit', label: 'Audit Trail', hint: 'Who changed what', icon: IconHistory, adminsOnly: true },
    { id: 'fees', label: 'Fees & Balances', hint: 'Schedule & payments', icon: IconCash, adminsOnly: true },
    { id: 'agents', label: 'AI Agents', hint: 'Build & run', icon: IconRobot, adminsOnly: true },
    { id: 'settings', label: 'Settings', hint: 'Ranking & promotion', icon: IconAdjustments, adminsOnly: true },
  ]},
];

export default function SecSidebar({ activePage, setActivePage, menuOpen, onCloseMenu, onSignOut }) {
  const inst = useInstitution();
  const myRole = (() => { try { return localStorage.getItem('arpis_role') || ''; } catch { return ''; } })();
  const isStudentRole = myRole === 'Student' || myRole === 'Parent';
  const computedScheme = useComputedColorScheme('light');
  const { setColorScheme } = useMantineColorScheme();
  const isDark = computedScheme === 'dark';

  const nav = (id, disabled) => {
    if (disabled) return;
    setActivePage(id);
    onCloseMenu?.();
  };

  const renderItem = (item) => {
    const active = activePage === item.id;
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => nav(item.id, item.soon)}
        disabled={item.soon}
        title={item.soon ? 'Arriving in an upcoming release' : undefined}
        aria-current={active ? 'page' : undefined}
        className={`${classes.item} ${active ? classes.itemActive : ''} ${active ? classes.secondaryActive : ''} ${item.soon ? classes.itemSoon : ''}`}
      >
        {active && !item.soon && (
          <motion.span
            layoutId="secnav-active"
            className={classes.activePill}
            transition={{ type: 'spring', bounce: 0.18, duration: 0.42 }}
          />
        )}
        <Icon size={17.5} stroke={2} className={classes.itemIcon} />
        <span className={classes.itemBody}>
          <span className={classes.itemLabel}>{item.label}</span>
          <span className={classes.itemHint}>{item.hint}</span>
        </span>
        {item.soon && <span className={classes.soonTag}>soon</span>}
      </button>
    );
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

      {/* Brand — the school, on the Secondary product */}
      <div className={classes.brand}>
        <div className={classes.brandButton} role="img" aria-label={inst?.display_name || 'ARPIS Secondary'}>
          {inst?.logo_src ? (
            <img src={inst.logo_src} alt="School logo" className={classes.logo} />
          ) : (
            <span className={`${classes.logoFallback} ${classes.secondaryLogo}`} aria-hidden="true">
              <IconSchool size={19} stroke={2} />
            </span>
          )}
          <span className={classes.brandText}>
            <span className={classes.brandName}>{inst?.display_name || 'ARPIS Secondary'}</span>
            <span className={classes.brandSub}>ARPIS Secondary</span>
          </span>
        </div>
      </div>

      {/* Grouped nav */}
      <nav className={classes.nav}>
        {isStudentRole && [STUDENT_MENU].map((group) => (
          <div key={group.label}>
            <div className={classes.groupLabel}>{group.label}</div>
            <div className={classes.groupItems}>{group.items.map(renderItem)}</div>
          </div>
        ))}
        {!isStudentRole && MENU_GROUPS.map((group) => (
          <div key={group.label}>
            <div className={classes.groupLabel}>{group.label}</div>
            <div className={classes.groupItems}>
              {group.items
                .filter((item) => (!item.officersOnly
                  || ['ExamOfficer', 'SchoolAdmin'].includes(myRole))
                  && (!item.adminsOnly || myRole === 'SchoolAdmin')
                  && (!item.staffGate || myRole !== 'Student'))
                .map(renderItem)}
            </div>
          </div>
        ))}
      </nav>

      {/* Role + sign out */}
      <div className={classes.footerNav}>
        {!isStudentRole && (
          <div className={classes.roleLine}>
            <IconUserCircle size={13} />
            Signed in as
            <b>{myRole === 'SchoolAdmin' ? 'School Administrator' : myRole || 'staff'}</b>
          </div>
        )}
        <button
          type="button"
          onClick={() => nav('account')}
          className={classes.utilityItem}
          aria-current={activePage === 'account' ? 'page' : undefined}
        >
          <IconUserCircle size={17} stroke={2} />
          <span>My account</span>
        </button>
        <button
          type="button"
          onClick={() => {
            // The shell clears the stored session only after the unsaved-work
            // guard has been answered — clearing it here would sign the user
            // out even when they choose to stay.
            onCloseMenu?.();
            onSignOut?.();
          }}
          className={`${classes.utilityItem} ${classes.danger}`}
        >
          <IconLogout size={17} stroke={2} />
          <span>Log out</span>
        </button>
      </div>

      <div className={classes.footer}>
        <div className={classes.footerThemeRow}>
          <span className={classes.footerCaps}>ARPIS Secondary</span>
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
        <div>A product of</div>
        <div><strong>JasadPlus Services International</strong></div>
      </div>
    </aside>
  );
}
