import { useEffect, useState } from 'react';
import { Users, Layers, BookOpen, School, Sparkles, ClipboardEdit, ArrowRight, Users2, BadgeCheck } from 'lucide-react';
import { PageHeader, StatCard, Spinner, Button } from '../../components/ui';
import { API, authFetch } from '../../lib/api';

const STATUS_LABELS = {
  not_started: ['Not started', 'text-mute'],
  draft: ['Draft', 'text-mute'],
  submitted: ['Awaiting review', ''],
  under_review: ['Under review', ''],
  returned: ['Returned to me', ''],
  approved: ['Approved', ''],
  published: ['Published', ''],
};

/** Secondary school dashboard — the school portal's home page.
 *  Students: their own records. Teachers: their classes and marks status.
 *  Admins: the school at a glance. */
export default function DashboardPage({ myRole, setActivePage }) {
  if (myRole === 'Student') return <StudentHome />;
  if (myRole === 'Teacher') return <TeacherHome setActivePage={setActivePage} />;
  return <AdminHome />;
}

function TeacherHome({ setActivePage }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    authFetch(`${API}/api/secondary/teacher/overview`).then((r) => (r.ok ? r.json() : null)).then(setData);
  }, []);
  if (!data) return <Spinner label="Loading your classes…" />;
  return (
    <div>
      <PageHeader
        eyebrow="School portal · My teaching"
        title="My Classes"
        subtitle={data.session
          ? `${data.session}${data.term ? `, Term ${data.term}` : ''} — your assignments and where each stands.`
          : 'No active session — the school administrator opens one.'}
      />

      {data.form_classes.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-4 mb-7">
          {data.form_classes.map((f) => (
            <StatCard key={f.id} icon={Users2} label={`Form class · ${f.class}`} value={f.students} note="students under your care" />
          ))}
        </div>
      )}

      {data.assignments.length === 0 ? (
        <div className="bg-white border border-line rounded-xl p-10 text-center text-mute text-sm">
          No class subjects assigned to you yet — the school administrator maps subjects to teachers.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.assignments.map((a, i) => {
            const [label, extra] = STATUS_LABELS[a.status] || [a.status, ''];
            return (
              <div key={a.class_subject_id}
                className="bg-white border border-line rounded-xl p-5 flex flex-col hover:border-[#c8d0dd] transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-display text-[16.5px] font-semibold text-ink truncate">{a.subject}</div>
                    <div className="text-[12.5px] text-mute mt-0.5">{a.class}</div>
                  </div>
                  <span className={`text-[10.5px] font-mono uppercase tracking-wide border rounded-full px-2.5 py-1 whitespace-nowrap ${extra}`}
                    style={{ borderColor: '#dfe4ee', background: '#fafbfd', color: a.status === 'approved' ? '#17603c' : undefined }}>
                    {label}
                  </span>
                </div>
                <div className="mt-4 text-[12.5px] text-mute flex items-center gap-1.5">
                  <BadgeCheck size={13} /> {a.marks}/{a.students} marks entered
                </div>
                <Button variant="ghost" className="mt-4 self-start" icon={ClipboardEdit}
                  onClick={() => setActivePage('scores')}>
                  Open entry grid <ArrowRight size={14} />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AdminHome() {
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
        eyebrow="School portal · Overview"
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

      <div className="mt-8 doc-sheet rounded-xl border border-line p-6">
        <h3 className="font-display text-[16.5px] font-semibold text-ink mb-2">The flow, end to end</h3>
        <ol className="space-y-2 text-[13px] text-mute list-decimal list-inside">
          <li><b className="text-ink">Student Registry</b> — enrol students one by one or by CSV import.</li>
          <li><b className="text-ink">Score Entry</b> — teachers key in CA and exam marks and submit.</li>
          <li><b className="text-ink">Review &amp; Publishing</b> — the exam officer approves every batch.</li>
          <li><b className="text-ink">Report Cards</b> — publish, print, and the student portal lights up.</li>
          <li><b className="text-ink">Affective &amp; Remarks</b> — ratings, remarks and attendance round the card out.</li>
        </ol>
      </div>
      <p className="mt-6 text-[11.5px] text-mute flex items-center gap-1.5">
        <School size={12} /> <Sparkles size={12} /> Every figure on this page reads the school's own database — nothing is shared.
      </p>
    </div>
  );
}
