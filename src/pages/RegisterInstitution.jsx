import { useEffect, useState } from 'react';
import { Button, Checkbox, PasswordInput, SimpleGrid, TextInput } from '@mantine/core';
import {
  IconArrowLeft as ArrowLeft,
  IconBuilding as Building2,
  IconCircleCheck as CheckCircle2,
  IconLock as Lock,
  IconMail as Mail,
  IconSchool as School,
  IconShieldCheck as ShieldCheck,
  IconUser as User,
} from '@tabler/icons-react';
import { API, APIReady } from '../lib/api';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import auth from './SignIn.module.css';
import classes from './RegisterInstitution.module.css';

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

export default function RegisterInstitution({ onDone, onBack, onOpenDoc }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    document.body.classList.add('arpis-public');
    return () => document.body.classList.remove('arpis-public');
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (password !== confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      await APIReady;
      const r = await fetch(`${API}/api/database/register-institution`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institution_name: name, admin_username: username.trim(),
          admin_password: password, contact_email: email.trim(),
        }),
      });
      const data = await r.json();
      if (!r.ok) { setError(data.detail || 'Registration could not be submitted.'); return; }
      setDone(data);
    } catch {
      setError('We can’t reach the server right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className={auth.page}>
        <div className={auth.split}>
          <aside className={auth.brandPanel}>
            <div className={auth.brandTop}>
              <button type="button" onClick={onBack || onDone} className={auth.back}>
                <ArrowLeft size={14} stroke={1.9} aria-hidden="true" /> Back
              </button>
              <img src={jpLogoWhite} alt="JasadPlus Services International" className={auth.logo} />
            </div>
            <div className={auth.brandCopy}>
              <p className={auth.eyebrow}>ARPIS University</p>
              <h1 className={auth.brandTitle}>
                Bring your institution<br />{' '}<em>onto ARPIS.</em>
              </h1>
              <p className={auth.brandLede}>
                Register your university or college. The platform team verifies the account,
                then your registry can sign in.
              </p>
            </div>
            <p className={auth.brandTrust}>
              <ShieldCheck size={15} stroke={1.8} aria-hidden="true" />
              ValuePlus services guaranteed
            </p>
          </aside>

          <main className={auth.formPanel}>
            <div className={`${auth.formShell} ${classes.wideShell}`}>
              <div className={`${auth.card} ${classes.doneCard}`}>
                <span className={classes.doneIcon}>
                  <CheckCircle2 size={26} stroke={1.8} aria-hidden="true" />
                </span>
                <h2 className={auth.cardTitle}>Registration received</h2>
                <p className={classes.doneBody}>
                  <strong className={classes.strong}>{done.code && done.code.replace(/-/g, ' ')}</strong> — your
                  institution's private records database is prepared and waiting for approval.
                </p>
                <div className={classes.noteBox}>
                  <div className={classes.noteRow}>
                    <School size={15} className={classes.noteIcon} stroke={1.9} aria-hidden="true" />
                    <span>
                      The platform team, <strong className={classes.strong}>JasadPlus Services International</strong>,
                      verifies and approves new institutions shortly after signup. You will then be able to
                      sign in with the admin account:
                    </span>
                  </div>
                </div>
                <div className={classes.usernameBox}>{username}</div>
                <Button
                  onClick={onDone}
                  fullWidth
                  size="md"
                  leftSection={<Lock size={15} stroke={2} />}
                  styles={accentButton}
                  className={classes.doneButton}
                >
                  Back to sign in
                </Button>
              </div>
              <div className={auth.footer}>
                <p className={auth.footerText}>
                  ARPIS — a product of JasadPlus Services International
                </p>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className={auth.page}>
      <div className={auth.split}>
        <aside className={auth.brandPanel}>
          <div className={auth.brandTop}>
            <button type="button" onClick={onBack || onDone} className={auth.back}>
              <ArrowLeft size={14} stroke={1.9} aria-hidden="true" /> Back
            </button>
            <img src={jpLogoWhite} alt="JasadPlus Services International" className={auth.logo} />
          </div>
          <div className={auth.brandCopy}>
            <p className={auth.eyebrow}>ARPIS University</p>
            <h1 className={auth.brandTitle}>
              Bring your institution<br />{' '}<em>onto ARPIS.</em>
            </h1>
            <p className={auth.brandLede}>
              Register your university or college. The platform team verifies the account,
              then your registry can sign in.
            </p>
          </div>
          <p className={auth.brandTrust}>
            <ShieldCheck size={15} stroke={1.8} aria-hidden="true" />
            ValuePlus services guaranteed
          </p>
        </aside>

        <main className={auth.formPanel}>
          <div className={`${auth.formShell} ${classes.wideShell}`}>
            <div className={auth.card}>
              <div className={auth.cardHead}>
                <div className={auth.headIcon}>
                  <Building2 size={19} stroke={2} aria-hidden="true" />
                </div>
                <div>
                  <h2 className={auth.cardTitle}>Register your institution</h2>
                  <p className={auth.cardSub}>Get the platform for your university or college</p>
                </div>
              </div>

              <form onSubmit={submit} className={auth.form}>
                <TextInput
                  autoFocus
                  size="md"
                  label="Institution name"
                  leftSection={<Building2 size={16} stroke={1.9} />}
                  placeholder="e.g. Federal College of Education (Technical), Akoka"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  classNames={fieldClassNames}
                />
                <TextInput
                  size="md"
                  label="Registry admin username"
                  leftSection={<User size={16} stroke={1.9} />}
                  placeholder="e.g. registry_admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  classNames={fieldClassNames}
                />
                <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
                  <PasswordInput
                    size="md"
                    label="Admin password"
                    placeholder="8+ characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    classNames={fieldClassNames}
                  />
                  <PasswordInput
                    size="md"
                    label="Confirm password"
                    placeholder="Repeat password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    classNames={fieldClassNames}
                  />
                </SimpleGrid>
                <TextInput
                  type="email"
                  size="md"
                  label="Contact email"
                  leftSection={<Mail size={16} stroke={1.9} />}
                  placeholder="registry@institution.edu.ng"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  classNames={fieldClassNames}
                />

                <div className={classes.consentRow}>
                  <Checkbox
                    size="sm"
                    radius={0}
                    checked={consent}
                    onChange={(e) => setConsent(e.currentTarget.checked)}
                    classNames={{ label: classes.consentLabel }}
                    label={(
                      <span>
                        I agree that JasadPlus may use these details to set up and support this
                        institution’s account. See the{' '}
                        <button type="button" className={classes.privacyLink}
                          onClick={() => onOpenDoc?.('privacy')}>
                          Privacy Policy
                        </button>.
                      </span>
                    )}
                  />
                </div>

                {error && (
                  <div className={auth.errorBox} role="alert">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  fullWidth
                  size="md"
                  disabled={busy || !name.trim() || !username.trim() || !password || !email.trim() || !consent}
                  loading={busy}
                  leftSection={<Building2 size={16} stroke={2} />}
                  styles={accentButton}
                  className={classes.submit}
                >
                  {busy ? 'Provisioning…' : 'Register institution'}
                </Button>
              </form>

              <p className={auth.footnote}>
                Your institution's records database is prepared immediately and held for approval by the
                platform team, <strong className={classes.strong}>JasadPlus Services International</strong>. No other
                university can see your institution, and your data never leaves your own database.
              </p>
            </div>

            <div className={auth.footer}>
              <p className={auth.footerText}>
                ARPIS — a product of JasadPlus Services International
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
