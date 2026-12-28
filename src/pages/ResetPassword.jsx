import { useEffect, useState } from 'react';
import { Button as MantineButton, PasswordInput } from '@mantine/core';
import {
  IconArrowLeft as ArrowLeft,
  IconCheck as Check,
  IconKey as KeyRound,
  IconLock as Lock,
  IconShieldCheck as ShieldCheck,
} from '@tabler/icons-react';
import { API, authFetch } from '../lib/api';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import auth from './SignIn.module.css';
import classes from './ResetPassword.module.css';

const accentButton = {
  root: {
    '--button-bg': 'var(--action)',
    '--button-hover': 'var(--action-hover)',
    '--button-color': 'var(--inverse-text)',
    height: '50px',
    borderRadius: 0,
    fontWeight: 600,
    fontSize: '15px',
  },
};

const fieldClassNames = { label: auth.inputLabel, input: auth.input };

// Public page behind the emailed reset link (#/reset/<token>). It never judges
// the token itself — an expired, used or unknown token is sent to the backend,
// whose messages come back verbatim so each failure stays distinct.
export default function ResetPassword({ token, onDone, onBack }) {
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.body.classList.add('arpis-public');
    return () => document.body.classList.remove('arpis-public');
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (next.length < 8) { setError('The new password needs at least 8 characters.'); return; }
    if (next !== confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      const r = await authFetch(`${API}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, next }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setError(data?.detail || 'Could not reset your password.'); return; }
      setDone(true);
    } catch {
      setError('We can’t reach the server right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // the backend's own distinction between a spent and a stale link
  const linkProblem = /expired|already used|invalid/i.test(error);

  return (
    <div className={auth.page}>
      <div className={auth.split}>
        <aside className={auth.brandPanel}>
          <div className={auth.brandTop}>
            {onBack && (
              <button type="button" onClick={onBack} className={auth.back}>
                <ArrowLeft size={14} stroke={1.9} aria-hidden="true" /> Back to home
              </button>
            )}
            <img src={jpLogoWhite} alt="JasadPlus Services International" className={auth.logo} />
          </div>
          <div className={auth.brandCopy}>
            <p className={auth.eyebrow}>Password reset</p>
            <h1 className={auth.brandTitle}>
              A new password.<br />{' '}<em>Same secure console.</em>
            </h1>
            <p className={auth.brandLede}>
              Choose a new password for your ARPIS account, then sign in from the same console.
            </p>
          </div>
          <p className={auth.brandTrust}>
            <ShieldCheck size={15} stroke={1.8} aria-hidden="true" />
            ValuePlus services guaranteed
          </p>
        </aside>

        <main className={auth.formPanel}>
          <div className={auth.formShell}>
            <div className={auth.card}>
              <div className={auth.cardHead}>
                <div className={auth.headIcon}>
                  <KeyRound size={19} stroke={2} aria-hidden="true" />
                </div>
                <div>
                  <h2 className={auth.cardTitle}>{done ? 'Password updated' : 'Choose a new password'}</h2>
                  <p className={auth.cardSub}>Password reset · ARPIS University</p>
                </div>
              </div>

              {done ? (
                <div className={classes.doneBody}>
                  <span className={classes.doneIcon}>
                    <Check size={24} stroke={2} aria-hidden="true" />
                  </span>
                  <p className={classes.successHint}>
                    Your password has been changed. Sign in with the new password from now on.
                  </p>
                  <MantineButton
                    onClick={onDone}
                    fullWidth
                    size="md"
                    styles={accentButton}
                    className={classes.doneButton}
                  >
                    Go to sign in
                  </MantineButton>
                </div>
              ) : (
                <form onSubmit={submit} className={auth.form}>
                  {!token && (
                    <div className={auth.errorBox} role="alert">
                      This page was opened without a reset link. Use the Forgot password? link on the sign-in page to get a new one.
                    </div>
                  )}
                  <PasswordInput
                    autoFocus
                    size="md"
                    label="New password"
                    leftSection={<Lock size={16} stroke={1.9} />}
                    placeholder="At least 8 characters"
                    value={next}
                    onChange={(e) => setNext(e.target.value)}
                    autoComplete="new-password"
                    classNames={fieldClassNames}
                  />
                  <PasswordInput
                    size="md"
                    label="Confirm new password"
                    leftSection={<Lock size={16} stroke={1.9} />}
                    placeholder="Type it again"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    classNames={fieldClassNames}
                  />

                  {error && (
                    <div className={auth.errorBox} role="alert">
                      {error}
                      {linkProblem && (
                        <span className={classes.errorNote}>
                          Start again from the Forgot password? link on the sign-in page.
                        </span>
                      )}
                    </div>
                  )}

                  <MantineButton
                    type="submit"
                    fullWidth
                    size="md"
                    disabled={busy || !next || !confirm}
                    loading={busy}
                    leftSection={<KeyRound size={15} stroke={2} />}
                    styles={accentButton}
                  >
                    {busy ? 'Saving…' : 'Set new password'}
                  </MantineButton>
                </form>
              )}
            </div>

            <div className={auth.footer}>
              <p className={auth.footerText}>
                A service of JasadPlus Services International
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
