import { useEffect, useState } from 'react';
import { Button, Checkbox, Textarea, TextInput } from '@mantine/core';
import {
  IconArrowLeft as ArrowLeft,
  IconCircleCheck as CheckCircle2,
  IconMail as Mail,
  IconMessage as MessageSquareText,
  IconPhone as Phone,
  IconSchool as School,
  IconShieldCheck as ShieldCheck,
  IconUser as PersonStanding,
} from '@tabler/icons-react';
import { API, APIReady } from '../lib/api';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';
import auth from './SignIn.module.css';
import classes from './SchoolEnquiry.module.css';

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

/**
 * ARPIS Secondary demo enquiry — every "Book a demo" button on the product page
 * lands here. No passwords or accounts: the request goes to the platform team,
 * who call the principal back to schedule a meeting or a live demo.
 */
export default function SchoolEnquiry({ onDone, onBack, onOpenDoc }) {
  const [school, setSchool] = useState('');
  const [person, setPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState(null);

  useEffect(() => {
    document.body.classList.add('arpis-public');
    return () => document.body.classList.remove('arpis-public');
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      await APIReady;
      const r = await fetch(`${API}/api/secondary/request-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school_name: school, contact_person: person.trim(),
          phone: phone.trim(), email: email.trim(), message: message.trim(),
          }),
      });
      const data = await r.json();
      if (!r.ok) { setError(data.detail || 'Your request could not be sent.'); return; }
      setReply(data);
    } catch {
      setError('We could not send your request. Please try again, or call +234 803 530 0989.');
    } finally {
      setBusy(false);
    }
  };

  if (reply) {
    return (
      <div className={auth.page}>
        <div className={auth.split}>
          <aside className={auth.brandPanel}>
            <div className={auth.brandTop}>
              <button type="button" onClick={onBack} className={auth.back}>
                <ArrowLeft size={14} stroke={1.9} aria-hidden="true" /> Back
              </button>
              <img src={jpLogoWhite} alt="JasadPlus Services International" className={auth.logo} />
            </div>
            <div className={auth.brandCopy}>
              <p className={auth.eyebrow}>ARPIS Secondary</p>
              <h1 className={auth.brandTitle}>
                Bring your school<br />{' '}<em>onto ARPIS.</em>
              </h1>
              <p className={auth.brandLede}>
                Termly results, class positions and printable report cards for Nigerian
                secondary schools. Leave your details and the platform team will call you back.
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
                <h2 className={auth.cardTitle}>Request received</h2>
                <p className={classes.replyBody}>{reply.message}</p>
                <p className={classes.replyNote}>
                  Prefer to reach us directly? Call <strong className={classes.strong}>+234 803 530 0989</strong>
                  {' '}or <strong className={classes.strong}>+44 7810 558239</strong>.
                </p>
                <Button
                  onClick={onDone}
                  fullWidth
                  size="md"
                  styles={accentButton}
                  className={classes.doneButton}
                >
                  Back to ARPIS Secondary
                </Button>
              </div>
              <div className={auth.footer}>
                <p className={auth.footerText}>
                  ARPIS Secondary — a product of JasadPlus Services International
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
            <button type="button" onClick={onBack} className={auth.back}>
              <ArrowLeft size={14} stroke={1.9} aria-hidden="true" /> Back
            </button>
            <img src={jpLogoWhite} alt="JasadPlus Services International" className={auth.logo} />
          </div>
          <div className={auth.brandCopy}>
            <p className={auth.eyebrow}>ARPIS Secondary</p>
            <h1 className={auth.brandTitle}>
              Bring your school<br />{' '}<em>onto ARPIS.</em>
            </h1>
            <p className={auth.brandLede}>
              Termly results, class positions and printable report cards for Nigerian
              secondary schools. Leave your details and the platform team will call you back.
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
                  <School size={19} stroke={2} aria-hidden="true" />
                </div>
                <div>
                  <h2 className={auth.cardTitle}>Book a demo</h2>
                  <p className={auth.cardSub}>Leave your details — we call you back</p>
                </div>
              </div>

              <form onSubmit={submit} className={auth.form}>
                <TextInput
                  autoFocus
                  size="md"
                  label="School name"
                  leftSection={<School size={16} stroke={1.9} />}
                  placeholder="e.g. Corona Secondary School, Agbara"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  classNames={fieldClassNames}
                />
                <TextInput
                  size="md"
                  label="Your name"
                  leftSection={<PersonStanding size={16} stroke={1.9} />}
                  placeholder="e.g. Mrs Adaeze Ude (Principal)"
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  classNames={fieldClassNames}
                />
                <TextInput
                  type="tel"
                  size="md"
                  label="Phone number"
                  leftSection={<Phone size={16} stroke={1.9} />}
                  placeholder="0803 555 0989"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  classNames={fieldClassNames}
                />
                <TextInput
                  type="email"
                  size="md"
                  label={<span>Email <span className={classes.optional}>(optional)</span></span>}
                  leftSection={<Mail size={16} stroke={1.9} />}
                  placeholder="registry@yourschool.edu.ng"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  classNames={fieldClassNames}
                />
                <Textarea
                  size="md"
                  rows={3}
                  label={<span>Message <span className={classes.optional}>(optional)</span></span>}
                  placeholder="When would you like a demo? Anything we should know?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  classNames={{ label: auth.inputLabel, input: `${auth.input} ${classes.textarea}` }}
                />

                <p className={classes.privacyNote}>
                  Privacy notice: we use the details above only to contact you about ARPIS
                  Secondary, and delete them once your enquiry is closed. Read the{' '}
                  <button
                    type="button"
                    className={classes.privacyLink}
                    onClick={() => onOpenDoc?.('privacy')}
                  >
                    Privacy Policy
                  </button>.
                </p>

                <div className={classes.consentRow}>
                  <Checkbox
                    size="sm"
                    radius={0}
                    checked={consent}
                    onChange={(e) => setConsent(e.currentTarget.checked)}
                    classNames={{ label: classes.consentLabel }}
                    label={(
                      <span>
                        I agree that JasadPlus may use these details to contact me about ARPIS
                        Secondary. See the{' '}
                        <button
                          type="button"
                          className={classes.privacyLink}
                          onClick={() => onOpenDoc?.('privacy')}
                        >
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
                  disabled={busy || !school.trim() || !person.trim() || !phone.trim() || !consent}
                  loading={busy}
                  leftSection={<MessageSquareText size={16} stroke={2} />}
                  styles={accentButton}
                  className={classes.submit}
                >
                  {busy ? 'Sending…' : 'Send request'}
                </Button>
              </form>

              <p className={auth.footnote}>
                No passwords here — this is an enquiry, not an account. The platform team,
                <strong className={classes.strong}> JasadPlus Services International</strong>, receives your
                request and calls you back to schedule a meeting or a live demo for your school.
              </p>
            </div>

            <div className={auth.footer}>
              <p className={auth.footerText}>
                ARPIS Secondary — a product of JasadPlus Services International
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
