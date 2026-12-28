import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Button as MButton,
  Modal as MModal,
  Paper,
  Loader,
  Group,
} from '@mantine/core';
import classes from './ui.module.css';

/* ---------------------------------------------------------------------------
   Shared presentation kit.

   Every export here kept its original prop signature during the UI migration,
   so pages could adopt the Mantine-based look without touching their logic.
   ------------------------------------------------------------------------- */

/* ---------- Animated count-up ---------- */
export function CountUp({ value, decimals = 0, duration = 1.1 }) {
  const reduce = useReducedMotion();
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(reduce ? target : 0);

  useEffect(() => {
    let raf;
    if (reduce) {
      // Defer to the next frame so the effect does not synchronously cascade a
      // render when the user has asked for reduced motion.
      raf = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(target * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);

  return (
    <>
      {display.toLocaleString('en-US', {
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals,
      })}
    </>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className={classes.header}>
      <div className={classes.headerMain}>
        {eyebrow && (
          <div className={classes.eyebrowRow}>
            <span className={classes.rule} aria-hidden="true" />
            <p className={classes.eyebrow}>{eyebrow}</p>
          </div>
        )}
        <h1 className={classes.title}>{title}</h1>
        {subtitle && <p className={classes.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  );
}

/* ---------- Stat card ---------- */
export function StatCard({ icon: Icon, label, value, note, accent = false, delay = 0 }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduce ? 0 : delay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      style={{ height: '100%' }}
    >
      <Paper withBorder p="lg" className={classes.stat}>
        <Group gap="md" align="flex-start" wrap="nowrap">
          {Icon && (
            <div className={`${classes.statIcon} ${accent ? classes.statIconAccent : ''}`}>
              <Icon size={19} stroke={2} />
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <p className={classes.statLabel}>{label}</p>
            <p className={classes.statValue}>
              <CountUp value={value} />
            </p>
            {note && <p className={classes.statNote}>{note}</p>}
          </div>
        </Group>
      </Paper>
    </motion.div>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide = false }) {
  return (
    <MModal
      opened={!!open}
      onClose={onClose}
      title={title}
      size={wide ? '48rem' : '32rem'}
      radius="lg"
      centered
      overlayProps={{ backgroundOpacity: 0.45, blur: 3 }}
      transitionProps={{ transition: 'pop', duration: 180 }}
    >
      {children}
    </MModal>
  );
}

/* ---------- Buttons ---------- */
const BUTTON_VARIANTS = {
  primary: { variant: 'filled', color: 'seal' },
  ghost: { variant: 'default', color: 'gray' },
  subtle: { variant: 'subtle', color: 'gray' },
  danger: { variant: 'filled', color: 'red' },
};

export function Button({ children, variant = 'primary', icon: Icon, className = '', ...props }) {
  const look = BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary;
  return (
    <MButton
      size="sm"
      radius={0}
      leftSection={Icon ? <Icon size={16} stroke={2} /> : undefined}
      className={className}
      {...look}
      {...props}
    >
      {children}
    </MButton>
  );
}

/* ---------- Empty state ---------- */
export function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className={classes.empty}>
      {Icon && (
        <div className={classes.emptyIcon}>
          <Icon size={22} stroke={1.8} />
        </div>
      )}
      <p className={classes.emptyTitle}>{title}</p>
      {hint && <p className={classes.emptyHint}>{hint}</p>}
      {action && <div className={classes.emptyAction}>{action}</div>}
    </div>
  );
}

/* ---------- Spinner ---------- */
export function Spinner({ label = 'Working…' }) {
  return (
    <div className={classes.spinner} role="status">
      <Loader size="sm" color="seal" type="oval" />
      <span>{label}</span>
    </div>
  );
}

/* ---------- Status badge ---------- */
const STATUS_TONES = {
  neutral: classes.statusNeutral,
  success: classes.statusSuccess,
  warning: classes.statusWarning,
  danger: classes.statusDanger,
  info: classes.statusInfo,
  brand: classes.statusBrand,
};

export function StatusBadge({ tone = 'neutral', children }) {
  return (
    <span className={`${classes.status} ${STATUS_TONES[tone] || STATUS_TONES.neutral}`}>
      {children}
    </span>
  );
}

/* ---------- Content reveal wrapper ---------- */
export function Reveal({ children, delay = 0 }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
