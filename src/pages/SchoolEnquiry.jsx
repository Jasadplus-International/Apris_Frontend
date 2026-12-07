import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Loader2, Mail, MessageSquareText, PersonStanding, Phone, School } from 'lucide-react';
import { API, APIReady } from '../lib/api';
import jpLogoWhite from '../assets/jasadplus_logo_white.png';

const RED = '#c8282c';
const RED_DEEP = '#8f1f22';

/**
 * ARPIS Secondary "register your school" page — a simple enquiry form. No
 * passwords or accounts: the request goes to the platform team, who call the
 * principal back to schedule a meeting or a live demo.
 */
export default function SchoolEnquiry({ onDone, onBack }) {
  const [school, setSchool] = useState('');
  const [person, setPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState(null);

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
      setError('Could not reach the server. Is the backend running?');
    } finally {
      setBusy(false);
    }
  };

  if (reply) {
    return (
      <div className="min-h-screen font-sans relative overflow-hidden" style={{ background: `linear-gradient(150deg, ${RED_DEEP} 0%, ${RED} 72%, #e06064 125%)` }}>
        <div aria-hidden className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
        <div className="relative max-w-md mx-auto px-6 min-h-screen flex flex-col">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="doc-sheet rounded-2xl p-8 mt-36">
            <CheckCircle2 size={44} style={{ color: '#1f7a4d' }} strokeWidth={1.8} />
            <h1 className="font-display text-2xl font-semibold text-ink tracking-tight mt-4">Request received</h1>
            <p className="text-[14px] text-mute mt-3 leading-relaxed">{reply.message}</p>
            <p className="text-[13px] text-mute leading-relaxed mt-3">
              Prefer to reach us directly? Call <strong className="text-ink">+234 803 530 0989</strong>
              {' '}or <strong className="text-ink">+44 7810 558239</strong>.
            </p>
            <button
              onClick={onDone}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl text-white font-semibold px-6 py-3.5 text-[14.5px] transition-opacity hover:opacity-90 shadow-lg"
              style={{ background: RED }}
            >
              Back to ARPIS Secondary
            </button>
          </motion.div>
          <div className="mt-auto py-8 text-center">
            <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-white/40">
              ARPIS Secondary — a product of JasadPlus Services International
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans relative overflow-hidden" style={{ background: `linear-gradient(150deg, ${RED_DEEP} 0%, ${RED} 72%, #e06064 125%)` }}>
      <div aria-hidden className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }} />

      <div className="relative max-w-md mx-auto px-6 min-h-screen flex flex-col">
        <div className="pt-16 pb-10">
          <button onClick={onBack} className="inline-flex items-center gap-1.5 text-white/60 hover:text-white text-[13px] transition-colors">
            <ArrowLeft size={14} /> Back
          </button>
          <motion.img
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            src={jpLogoWhite} alt="JasadPlus Services International" className="mt-8 h-12 object-contain"
          />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}
          className="doc-sheet rounded-2xl p-8"
        >
          <div className="flex items-center gap-3 pb-5 border-b border-line">
            <div className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ background: RED }}>
              <School size={19} className="text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-ink tracking-tight">Register your school</h1>
              <p className="text-[12px] text-mute mt-0.5">Leave your details — we call you back</p>
            </div>
          </div>

          <form onSubmit={submit} className="pt-6 space-y-4">
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">School name</label>
              <div className="relative">
                <School size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input autoFocus className="field icon" placeholder="e.g. Corona Secondary School, Agbara"
                  value={school} onChange={(e) => setSchool(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Your name</label>
              <div className="relative">
                <PersonStanding size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input className="field icon" placeholder="e.g. Mrs Adaeze Ude (Principal)"
                  value={person} onChange={(e) => setPerson(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Phone number</label>
              <div className="relative">
                <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input type="tel" className="field icon" placeholder="0803 555 0989"
                  value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Email <span className="font-normal">(optional)</span></label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input type="email" className="field icon" placeholder="registry@yourschool.edu.ng"
                  value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-mute mb-1.5">Message <span className="font-normal">(optional)</span></label>
              <textarea rows={3} className="field" placeholder="When would you like a demo? Anything we should know?"
                value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>

            {error && (
              <div className="text-[12.5px] rounded-lg px-3 py-2.5" style={{ background: '#fdecec', color: '#a4241e', border: '1px solid #f5c6c4' }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !school.trim() || !person.trim() || !phone.trim()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl text-white font-semibold px-6 py-3.5 text-[14.5px] transition-opacity hover:opacity-90 disabled:opacity-45 shadow-lg"
              style={{ background: RED }}
            >
              {busy ? <Loader2 size={17} className="animate-spin" /> : <MessageSquareText size={16} />}
              {busy ? 'Sending…' : 'Send request'}
            </button>
          </form>

          <p className="mt-6 text-[11px] text-mute leading-relaxed">
            No passwords here — this is an enquiry, not an account. The platform team,
            <strong className="text-ink"> JasadPlus Services International</strong>, receives your
            request and calls you back to schedule a meeting or a live demo for your school.
          </p>
        </motion.div>

        <div className="mt-auto py-8 text-center">
          <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-white/40">
            ARPIS Secondary — a product of JasadPlus Services International
          </p>
        </div>
      </div>
    </div>
  );
}
