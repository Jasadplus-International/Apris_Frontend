import { useState } from 'react';
import { Button, PasswordInput, TextInput } from '@mantine/core';
import {
  IconArrowLeft as ArrowLeft,
  IconArrowRight as ArrowRight,
  IconKey as KeyRound,
  IconLock as Lock,
  IconSchool as School,
  IconShieldCheck as ShieldCheck,
  IconUser as User,
} from '@tabler/icons-react';
import { API, APIReady, authFetch } from '../lib/api';
import { refreshInstitution } from '../lib/useInstitution';
import { touchSession } from '../lib/session';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import classes from './SignIn.module.css';

/* Accent buttons: Mantine reads its colours from button CSS variables, so the
   page's accent token drives filled buttons in both themes. */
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

const codeInput = {
  input: {
    fontFamily: 'var(--font)',
    fontSize: '16px',
    letterSpacing: '0.4em',
    textAlign: 'center',
  },
};

const fieldClassNames = { label: classes.inputLabel, input: classes.input };

export default function SignIn({ onSignedIn, onBack, onRegister, product = 'university' }) {
  const secondary = product === 'secondary';
  const [schoolCode, setSchoolCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mfa, setMfa] = useState(null); // challenge after password, when MFA is on
  const [code, setCode] = useState('');
  // forgot-password panel (university flow only — school accounts have no
  // email on record and keep the "ask your school administrator" line)
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotName, setForgotName] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotErr, setForgotErr] = useState('');

  const submitForgot = async (e) => {
    e.preventDefault();
    if (!forgotName.trim() || forgotBusy) return;
    setForgotBusy(true); setForgotMsg(''); setForgotErr('');
    try {
      await APIReady;
      const r = await authFetch(`${API}/api/auth/request-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: forgotName.trim() }),
      });
      const data = await r.json().catch(() => null);
      // the backend's intentionally generic reply comes back verbatim — it
      // deliberately says nothing about whether that account exists
      if (typeof data?.message === 'string' && data.message) {
        setForgotMsg(data.message);
        setForgotName('');
        return;
      }
      setForgotErr('We can’t reach the school server right now. Please try again.');
    } catch {
      setForgotErr('We can’t reach the school server right now. Please try again.');
    } finally {
      setForgotBusy(false);
    }
  };

  const finish = async (data) => {
    try {
      localStorage.setItem('arpis_token', data.access_token);
      localStorage.setItem('arpis_role', data.role || '');
      localStorage.setItem('arpis_product', product);
      // A brand-new school account must choose its own password before the
      // records open; the secondary shell reads this flag and shows the gate.
      if (data.must_change_password) localStorage.setItem('arpis_must_change_password', '1');
      else localStorage.removeItem('arpis_must_change_password');
    } catch { /* storage unavailable */ }
    touchSession(); // start the shared-computer idle clock at sign-in
    await refreshInstitution();
    onSignedIn(data);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password || busy) return;
    if (secondary && !schoolCode.trim()) return;
    setBusy(true);
    setError('');
    try {
      await APIReady;
      if (secondary) {
        // school-code sign-in: students use their admission number, staff their
        // username — resolved inside their own school's own database.
        const r = await authFetch(`${API}/api/auth/secondary/school-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ school_code: schoolCode.trim(), username: username.trim(), password }),
        });
        if (!r.ok) {
          const detail = await r.json().catch(() => null);
          setError(detail?.detail || 'Incorrect school code, username or password.');
          return;
        }
        const data = await r.json();
        if (data.mfa_required) { setMfa(data); setBusy(false); return; }
        await finish(data);
        return;
      }
      const body = new URLSearchParams({ username: username.trim(), password, grant_type: 'password' });
      const r = await authFetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!r.ok) {
        const detail = await r.json().catch(() => null);
        setError(detail?.detail || 'Incorrect username or password.');
        return;
      }
      const data = await r.json();
      if (data.mfa_required) { // two-factor step-up: ask for the authenticator code
        setMfa(data);
        setBusy(false);
        return;
      }
      await finish(data);
    } catch {
      setError('We can’t reach the school server right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitMfa = async (e) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const r = await authFetch(`${API}/api/auth/mfa/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pre_token: mfa.challenge_token, code: code.trim() }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) { setError(data?.detail || 'That code is not valid.'); return; }
      await finish(data);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={classes.page}>
      <div className={classes.split}>
        <aside className={classes.brandPanel}>
          <div className={classes.brandTop}>
            <button type="button" onClick={onBack} className={classes.back}>
              <ArrowLeft size={14} stroke={1.9} aria-hidden="true" />
              {secondary ? 'ARPIS Secondary home' : 'Back to home'}
            </button>
            <img
              src={jpLogoWhite}
              alt="JasadPlus Services International"
              className={classes.logo}
            />
          </div>

          <div className={classes.brandCopy}>
            <p className={classes.eyebrow}>{secondary ? 'ARPIS Secondary' : 'ARPIS University'}</p>
            <h1 className={classes.brandTitle}>
              Welcome back.<br />{' '}
              <em>{secondary ? 'Your school office, in one console.' : 'The registry, in one console.'}</em>
            </h1>
            <p className={classes.brandLede}>
              {secondary
                ? 'Termly results, class positions and printable report cards — for teachers, exam officers and school administrators.'
                : 'Enter results, generate broadsheets and print official sheets for your institution — from one secure console.'}
            </p>
          </div>

          <p className={classes.brandTrust}>
            <ShieldCheck size={15} stroke={1.8} aria-hidden="true" />
            ValuePlus services guaranteed
          </p>
        </aside>

        <main className={classes.formPanel}>
          <div className={classes.formShell}>
            <div className={classes.card}>
              <div className={classes.cardHead}>
                <div className={classes.headIcon}>
                  <School size={19} stroke={2} aria-hidden="true" />
                </div>
                <div>
                  <h2 className={classes.cardTitle}>
                    {secondary ? 'Sign in to your school' : 'Sign in'}
                  </h2>
                  <p className={classes.cardSub}>
                    {secondary ? 'ARPIS Secondary · your school code first' : 'Enter your institution account'}
                  </p>
                </div>
              </div>

              {mfa ? (
                <form onSubmit={submitMfa} className={classes.form}>
                  <p className={classes.hint}>
                    Two-factor sign-in — open your authenticator app and enter the
                    6-digit code for <span className={classes.monoStrong}>{username.trim()}</span>.
                  </p>
                  <TextInput
                    autoFocus
                    size="md"
                    label="Authenticator code"
                    inputMode="numeric"
                    placeholder="______"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, ''))}
                    styles={codeInput}
                    classNames={fieldClassNames}
                  />
                  {error && (
                    <div className={classes.errorBox} role="alert">
                      {error}
                    </div>
                  )}
                  <Button
                    type="submit"
                    fullWidth
                    size="md"
                    disabled={busy || code.length !== 6}
                    loading={busy}
                    leftSection={<Lock size={15} />}
                    styles={accentButton}
                  >
                    {busy ? 'Checking…' : 'Verify code'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={submit} className={classes.form}>
                  {secondary && (
                    <TextInput
                      autoFocus
                      size="md"
                      label="School code"
                      leftSection={<School size={16} stroke={1.9} />}
                      placeholder="e.g. corona-secondary"
                      value={schoolCode}
                      // school codes are generated lowercase; accept a typed or
                      // pasted code without making the user mind the case
                      onChange={(e) => setSchoolCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      classNames={fieldClassNames}
                    />
                  )}
                  <TextInput
                    autoFocus={!secondary}
                    size="md"
                    label={secondary ? 'Username or admission number' : 'Username'}
                    leftSection={<User size={16} stroke={1.9} />}
                    placeholder={secondary ? 'e.g. CRS/2026/0001' : 'e.g. registry_admin'}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    classNames={fieldClassNames}
                  />
                  <PasswordInput
                    size="md"
                    label="Password"
                    leftSection={<Lock size={16} stroke={1.9} />}
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    classNames={fieldClassNames}
                  />

                  {error && (
                    <div className={classes.errorBox} role="alert">
                      {error}
                    </div>
                  )}

                  <Button
                    type="submit"
                    fullWidth
                    size="md"
                    disabled={busy || !username.trim() || !password || (secondary && !schoolCode.trim())}
                    loading={busy}
                    leftSection={<Lock size={15} />}
                    styles={accentButton}
                  >
                    {busy ? 'Signing in…' : 'Sign in'}
                  </Button>
                </form>
              )}

              <p className={classes.footnote}>
                {secondary
                  ? 'Students sign in with their admission number and school code. If you have forgotten your password, ask your school administrator.'
                  : (
                    <>
                      Your account is issued by your institution’s registry.{' '}
                      <button
                        type="button"
                        onClick={() => { setForgotOpen(true); setForgotMsg(''); setForgotErr(''); }}
                        className={classes.footnoteLink}
                      >
                        Forgot password?
                      </button>
                    </>
                  )}
              </p>

              {forgotOpen && !secondary && (
                <form onSubmit={submitForgot} className={classes.forgotPanel}>
                  <TextInput
                    autoFocus
                    size="md"
                    label="Username"
                    leftSection={<User size={16} stroke={1.9} />}
                    placeholder="e.g. registry_admin"
                    value={forgotName}
                    onChange={(e) => setForgotName(e.target.value)}
                    autoComplete="username"
                    classNames={fieldClassNames}
                  />
                  <Button
                    type="submit"
                    fullWidth
                    size="md"
                    disabled={forgotBusy || !forgotName.trim()}
                    loading={forgotBusy}
                    leftSection={<KeyRound size={14} stroke={2} />}
                    styles={accentButton}
                  >
                    {forgotBusy ? 'Sending…' : 'Send reset link'}
                  </Button>
                  {forgotMsg && (
                    <div className={classes.successBox} role="status">
                      {forgotMsg}
                    </div>
                  )}
                  {forgotErr && (
                    <div className={classes.errorBox} role="alert">
                      {forgotErr}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className={classes.forgotBack}
                  >
                    Back to sign in
                  </button>
                </form>
              )}
            </div>

            {!secondary && (
              <button
                type="button"
                onClick={onRegister}
                className={classes.registerLink}
              >
                New institution?{' '}
                <span className={classes.registerAccent}>
                  Register your university <ArrowRight size={13} stroke={2} aria-hidden="true" />
                </span>
              </button>
            )}

            <div className={classes.footer}>
              <p className={classes.footerText}>
                A service of JasadPlus Services International
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
