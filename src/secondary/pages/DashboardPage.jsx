import { useEffect, useState } from 'react';
import { Users, Layers, BookOpen, School, Sparkles } from 'lucide-react';
import { PageHeader, StatCard, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

/** Secondary school dashboard — live counts from the school's own database. */
export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [currentTerm, setCurrentTerm] = useState(null);

  useEffect(() => {
    (async () => {
      const [sr, cr, subr, ser] = await Promise.all([
        authFetch(`${API}/api/secondary/students?limit=1`),
        authFetch(`${API}/api/secondary/classes`),
        authFetch(`${API}/api/secondary/subjects`),
        authFetch(`${API}/api/secondary/sessions`),
      ]);
      const out = {};
      if (sr.ok) out.students = (await sr.json()).total || 0;
      if (cr.ok) out.classes = (await cr.json()).length;
      if (subr.ok) out.subjects = (await subr.json()).length;
      if (ser.ok) {
        const sessions = await ser.json();
        const active = sessions.find((s) => s.is_active) || sessions[0];
        const term = (active?.terms || []).find((t) => t.is_current);
        setCurrentTerm(term && active ? { session: active.session_name, term: term.term_number } : null);
      }
      setData(out);
    })();
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Records · Overview"
        title="Dashboard"
        subtitle={currentTerm
          ? `Working term: ${currentTerm.session}, Term ${currentTerm.term_number}.`
          : 'School records at a glance.'}
      />
      {!data ? <Spinner label="Loading school figures…" /> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <StatCard icon={Users} label="Enrolled students" value={data.students ?? 0} accent />
          <StatCard icon={Layers} label="Class arms" value={data.classes ?? 0} note="JSS & SSS arms in use" />
          <StatCard icon={BookOpen} label="Subjects offered" value={data.subjects ?? 0} />
        </div>
      )}

      <div className="mt-8 grid md:grid-cols-2 gap-4">
        <div className="doc-sheet rounded-xl border border-line p-6">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-9 h-9 rounded-lg grid place-items-center" style={{ background: '#fbeeee', color: '#c8282c' }}>
              <Sparkles size={17} />
            </div>
            <h3 className="font-display text-[16.5px] font-semibold text-ink">Arriving next on this platform</h3>
          </div>
          <ul className="space-y-2 text-[13px] text-mute">
            {[
              'Score entry — configurable CA and exam marks per subject',
              'Review & publishing — the exam officer approval workflow',
              'Report cards — WAEC grading, positions, printable PDFs',
              'Student portal — self-service results by admission number',
            ].map((x) => <li key={x} className="flex items-start gap-2">
              <School size={13} className="mt-0.5 shrink-0 text-mute/60" /> {x}
            </li>)}
          </ul>
        </div>
        <div className="doc-sheet rounded-xl border border-line p-6">
          <h3 className="font-display text-[16.5px] font-semibold text-ink mb-2">Getting started</h3>
          <ol className="space-y-2 text-[13px] text-mute list-decimal list-inside">
            <li>Check <b className="text-ink">Sessions &amp; Terms</b> — setup data ships ready (2025/2026 terms 1–3).</li>
            <li>Enrol students in the <b className="text-ink">Student Registry</b> — one by one or by CSV import.</li>
            <li>Score entry opens with the next release; your classes and subjects are already wired for it.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
