import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Printer, Award, User } from 'lucide-react';
import { PageHeader, Spinner, EmptyState } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const RED = '#c8282c';
const VERDICT_LABELS = {
  promoted: 'Admitted to the next class',
  promoted_on_trial: 'Promoted on trial',
  advised_to_repeat: 'Advised to repeat',
};

/** The student portal — only the signed-in student's own published results. */
export default function PortalPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await authFetch(`${API}/api/secondary/portal/results`);
        if (r.ok) setData(await r.json());
      } finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <Spinner label="Loading your results…" />;
  if (!data) {
    return <EmptyState icon={User} title="Your results will appear here"
      hint="They are published by the school office once the term is complete. Check back soon." />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="My Results"
        subtitle={`${data.profile.name} · ${data.profile.admission_number} · ${data.profile.class}`}
      />

      {data.results.length === 0 ? (
        <EmptyState icon={Award} title="No published results yet"
          hint="Your report cards appear here the moment the school publishes the term." />
      ) : (
        <div className="space-y-5">
          {data.results.map((res, i) => (
            <motion.div key={res.term_id}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: Math.min(i * 0.06, 0.4) }}
              className="doc-sheet rounded-xl border border-line overflow-hidden">
              <div className="px-4 py-3 border-b border-line bg-[#fafbfd] flex flex-wrap items-center gap-3 text-[13px]">
                <span className="font-display font-semibold text-ink text-[15px]">
                  {res.session} · Term {res.term}
                </span>
                {res.position && (
                  <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-wide text-mute">
                    Position {res.position} of {res.class_size}
                  </span>
                )}
                {res.average != null && (
                  <span className="font-mono text-[12.5px] text-mute">Average {res.average}%</span>
                )}
                <button
                  onClick={() => window.open(`${API}/api/secondary/results/student/${data.profile.student_id}/report-card.pdf?term_id=${res.term_id}`, '_blank')}
                  className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:opacity-80"
                  style={{ color: RED }}
                >
                  <Printer size={14} /> Print report card
                </button>
              </div>
              {/* printable via the staff route only when the backend knows the student id */}
              <TermTable res={res} />
              {res.promotion_verdict && (
                <div className="px-4 py-2.5 text-[13px] font-semibold" style={{ background: '#edf9f1', color: '#17603c' }}>
                  {VERDICT_LABELS[res.promotion_verdict] || res.promotion_verdict}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function TermTable({ res }) {
  const componentNames = [];
  for (const s of res.subjects) {
    for (const n of Object.keys(s.component_scores || {})) {
      if (!componentNames.includes(n)) componentNames.push(n);
    }
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] font-mono uppercase tracking-[0.08em] text-mute border-b border-line bg-white">
            <th className="px-4 py-2.5">Subject</th>
            {componentNames.map((n) => <th key={n} className="px-2 py-2.5 text-center whitespace-nowrap">{n}</th>)}
            <th className="px-2 py-2.5 text-center">Total</th>
            <th className="px-2 py-2.5 text-center">Grade</th>
            <th className="px-2 py-2.5 text-center">Remark</th>
          </tr>
        </thead>
        <tbody>
          {res.subjects.map((s) => (
            <tr key={s.subject} className="border-b border-line/70 last:border-0">
              <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">{s.subject}</td>
              {componentNames.map((n) => (
                <td key={n} className="px-2 py-2.5 text-center font-mono tabular-nums">
                  {s.component_scores?.[n] ?? '—'}
                </td>
              ))}
              <td className="px-2 py-2.5 text-center font-mono tabular-nums font-semibold">{s.total}</td>
              <td className="px-2 py-2.5 text-center font-bold" style={{ color: s.is_credit === false ? '#a4241e' : '#17603c' }}>
                {s.grade}
              </td>
              <td className="px-2 py-2.5 text-center text-mute whitespace-nowrap">{s.remark}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
