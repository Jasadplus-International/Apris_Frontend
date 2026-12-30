# ARPIS Secondary — remediation plan and progress

Written from the joint view of the school owner and the full-stack engineer.
The rule for the order is simple: **a published mark, position, attendance
figure or promotion verdict must be defensible before we add anything new.**

## Release 1 — trust the results (implemented in this batch)

### 1. Teacher → subject assignment
- **Frontend:** `Classes & Subjects` now opens a per-arm panel listing every
  mapped subject, its student count, and a teacher dropdown. Form teachers and
  subject teachers are both editable there. Teachers can be unassigned; a
  subject can be removed from an arm when it has no marks.
- **Backend:** existing `PUT /class-subjects/{id}/assign` is now paired with
  `DELETE /class-subjects/{id}/assign`. `GET /classes/{id}/subjects` returns
  student counts.
- **Guards:** deleting a subject is refused while it is mapped; removing a
  mapped subject is refused once it has score submissions.

### 2. Review the actual marks
- **Frontend:** every submission card has **View marks**, which opens a
  read-only grid with component maxima, per-student totals, entered-by /
  reviewed-by, and the officer's note. Approve / Return are available from the
  same drawer.
- **Backend:** `GET /score-submissions` now returns `class_subject_id`,
  `term_id`, `class_id`, `session_id`, `components`, and
  `complete_students`, so the UI can show “x of y students complete” rather
  than the old “40/10 marks”.

### 3. Publish / republish integrity
- **Readiness:** new `GET /results/readiness?term_id=...` returns approved,
  awaiting-officer, draft, not-started and student counts plus every batch's
  status.
- **Publish dialog:** the admin sees the checklist, the outstanding batches,
  and a deliberate “publish approved subjects only” option. Publishing is
  blocked by default when any offered subject is unfinished.
- **Republish:** the button remains after publication. Republishing
  recalculates marks and positions and **preserves remarks and attendance**
  (this was previously wiped by the delete-and-reinsert publication code).
- **Published-term lock:** `POST /scores` now refuses edits when
  `terms.result_published` is true; `GET /scores` returns `term_published` so
  the grid renders read-only. Editing requires reopening the term.

### 4. Score entry correctness
- Over-maximum values are **errors, not silent clamps**. One decimal place is
  enforced; Save/Submit are blocked until the errors are fixed.
- **Paste a block from Excel** directly into the grid (tab/newline separated),
  with validation applied cell by cell.
- Submit opens a completeness dialog listing the students with blanks; blanks
  remain “not taken” and are still never scored as zero.
- The footer shows completion and the number of marks needing attention.

### 5. Promotion safety
- The preview now shows the **next class** (`JSS1A → JSS2A`, or “Graduate”).
- **Graduate is offered only for SS3.** The backend also refuses a graduate
  decision for a junior student with a clear message.
- Session name must match `YYYY/YYYY`; applying opens a confirmation dialog
  with promotion/repeat/graduate counts and a required check.
- Backend thresholds now reject a repeat/trial gap (`repeat_below` must be
  below `trial_min`), and the settings screen enforces the same rule.

### 6. Attendance single source
- The attendance date now uses the **local date**, not UTC (fixes the
  after-midnight “yesterday” default in Nigeria).
- The register warns before saving with unmarked students.
- Report-card attendance prefers the register. `PUT /results/remarks` now
  refuses manual attendance once the register has entries, and the Report Cards
  modal shows the register totals as read-only instead of editable fields.
- Term start/end dates are editable from `Sessions & Terms`; attendance and
  report cards use that span.

### 7. Settings and calendar
- Term weights are hidden when “equal mean” is selected, shown with a live
  total when weighted, and refused unless they total 100%.
- Repeat / trial / promotion thresholds are validated as a continuous band.
- Creating a session no longer activates it silently. Activation, “make
  current”, and “end term” all confirm first.

### 8. Parent and guardian portal
- `GET /portal/wards` lists every linked child; the portal has a ward switcher.
- `/portal/overview`, `/portal/me` and `/portal/results` accept
  `student_id` and enforce guardian links server-side.
- Parent overview was previously broken (it called the student-only path and
  returned 404); it now resolves a ward correctly.
- Portal results include teacher/principal remarks and attendance; pending
  subjects are labelled instead of silently omitted.
- The student profile now creates/resets/disconnects both **student** and
  **guardian** logins and shows the password once with a copy button.
- A guardian username that belongs to a student/staff account is refused.

### 9. Teacher data isolation
- `GET /scores` now applies the same ownership check as writes: a teacher can
  only open their own class-subject grid.
- `GET /score-submissions` filters teachers to their own assignments.
- Exam officers and school admins retain school-wide review access.

### 10. Public front door
- Secondary platform page now carries a **pricing** section (per student per
  term, SMS at cost, migration included), **WhatsApp** and **phone** links in
  the hero and footer, and a written-quote CTA.
- The school enquiry form now requires a **privacy/consent checkbox** linked to
  the Privacy Policy before it can be submitted.
- Developer-language errors (“Is the backend running?”) replaced with
  user-facing copy across the public/auth pages.

### 11. Audit trail
- New admin-only `GET /audit/scores` endpoint returns every score change with
  student, admission number, class, subject, component, old → new value, who
  changed it, and when.
- New **Audit Trail** page in the secondary sidebar with filters (student
  search, class arm, term) and CSV export.
- This is the owner’s answer to “who changed this mark?”.

### 12. Exports
- `GET /exports/students.csv` — the full registry with class, session, status,
  guardian contacts and fee status.
- `GET /exports/results.csv?term_id=` — one row per student per subject, with
  every component, total, percentage, grade, position, verdict, remarks and
  attendance.
- `GET /exports/attendance.csv?day=...&class_id=...` (or `term_id=...`) — the
  daily register or a whole term's register.
- **Export CSV** buttons on Student Registry, Report Cards and Attendance.
- CSV responses start with a UTF-8 BOM so Excel opens names and symbols
  correctly on Windows.

### 13. Bulk portal provisioning
- `POST /students/portal/bulk` creates or resets a student login for every
  current student in a class arm in one action, returning a one-time credential
  sheet.
- The Student Registry has a **Portal logins** dialog for this, with CSV
  download.
- A username collision with a staff/other account is reported per student,
  never silently overwritten.

### 14. Withdraw results without destroying them
- New `withdrawn_at` flag on `result_publications` (schema + boot migration).
- `POST /results/unpublish?term_id=` hides the publication from parents,
  report cards, transcripts, exports and promotion previews immediately.
- Marks, remarks and attendance stay in the database; republishing clears
  `withdrawn_at` and restores the same cards.
- The Publish/Republish dialog now offers **Withdraw results** with a clear
  confirmation.

### 15. Follow-up pass (issues found while testing the fixes)
- **Form-teacher selector** now uses the staff user id (it was comparing a
  username against id values, so the select looked empty). Name order aligned
  with the staff directory.
- **Teacher scoping:** `/classes` and `/classes/{id}/subjects` return only the
  arms/subjects a teacher actually works with; affective ratings and attendance
  exports are form-teacher-only. The UI shows read-only teacher names to
  non-admins instead of controls that would 403.
- **All-session term selection** in Score Entry, Affective & Remarks and Report
  Cards, so a past term can be corrected without changing the active session.
- **Registry polish:** gender capitalised, dates shown `dd/mm/yyyy`, mobile
  action targets enlarged, subtitle grammar fixed.
- **Conventions grid:** header labels wrap instead of clipping
  (“Leadership Skills” no longer becomes “adership Skills”).
- **Bulk messaging:** Email-all and SMS-all now open a confirmation dialog with
  recipient count and a charges warning.
- **PDF downloads:** report cards, transcripts and exports download via a real
  anchor with the object URL revoked after a delay, avoiding popup blockers.
- **Attendance integrity:** register totals use term dates, falling back to
  session dates; if neither is set they do **not** count all history into one
  term. Portal term cards now show the same register totals as the PDF.
- **Student lifecycle:** withdrawing/transferring/graduating deactivates the
  student login; reactivating restores it. Bulk portal provisioning skips
  non-active students.
- **Dashboard:** fixed the stale `term_number` property that hid “Term 3” from
  the working-term line.
- **Marketing honesty:** removed the secondary-page “MFA for staff logins”
  claim (the secondary shell has no MFA enrolment screen).
- **Public forms:** university registration now has the same privacy/consent
  checkbox as the school enquiry form.
- **Session handling:** `authFetch` also clears the stored product on a 401.
- **Startup launcher:** `start_arpis.bat` now runs the venv uvicorn on port
  8010 (the frontend proxy target); `python main.py` also binds 8010 instead
  of the unrelated 8000 service.

### 16. Review pass — correctness and the next features (this batch)

**Score entry**
- **Pasted blocks keep their rows.** A blank line inside a pasted Excel block is
  a student with no mark; it is preserved, and only the trailing newline's empty
  line is dropped. Marks can no longer shift onto the wrong student.
- **No silent rewriting of marks.** Commas and minus signs are rejected with an
  error (the raw text stays visible to correct), instead of being stripped into
  a different number. One-decimal and maximum checks are unchanged.
- **Unsaved work is protected.** Changing class arm, subject or term asks first;
  leaving the page (menu, hash edit, sign-out) and closing the tab warn too.
  The same guard covers the attendance register's class/date change.

**Access and money**
- **Menu restrictions are route restrictions.** Typing `#/secondary/settings`,
  `promotion`, `staff`, `fees`, `agents`, `audit`, `reportcards` or `review`
  without the matching role shows an access-denied pane instead of the page.
- **Payments are voided, never deleted.** New
  `POST /fees/payments/{id}/void` records who and why; `DELETE` now answers 405.
  Voided receipts stay in the history (struck through, with the reason) and stop
  counting towards the balance.
- **Report Cards no longer confuse a load failure with an unpublished term.**
  Only a 404 shows the publishing call-to-action; any other failure shows the
  server's message with a retry.

**New**
- **First-sign-in password change.** The Account page (all school roles) calls
  the existing `/api/auth/secondary/change-password`. Created/reset accounts
  carry `must_change_password`; the token's `mcp` claim makes every other
  secondary endpoint refuse until it is cleared, and the shell shows a
  non-dismissable change-password gate.
- **Bulk report cards.** `GET /results/term/{term_id}/report-cards.zip` bundles
  every published card in one download (optionally one class arm). A card that
  fails to render is counted and skipped; the rest are delivered.
- **Missing-marks warning before approval.** Approving a batch now opens a
  confirmation that states how many marks are blank (and how many students are
  incomplete) before the batch locks.
- **Printable class broadsheet.** Report Cards has “Print class broadsheet”:
  students × subjects with totals, averages, positions and verdicts, printable
  in A4 landscape from the same published snapshot the CSV uses.
- **QR verification on report cards.** Every generated card (download, ZIP,
  email, parent portal) prints a QR that opens a public signed verification page
  showing the school, student, class, term, totals, average and position. The
  token is signed, cannot be forged, and the page reflects withdrawal.

## Verification performed

- `npm run build` — passes.
- Targeted `eslint` on every changed frontend page — no new errors beyond the
  pre-existing `react-hooks/set-state-in-effect` pattern used across the app.
- Backend `compileall` on every edited module — passes.
- Backend integration tests (run individually because the shared Supabase
  project has a hard connection-slot limit):
  - `test_grading_engine_pure_functions` — pass
  - `test_school_settings_roundtrip` — pass
  - `test_publish_and_report_card` — pass
  - `test_affective_and_remarks` — pass
  - `test_guardian_portal_flow` — pass
  - `test_promotion_flow` + `test_promotion_graduate_ss3` — pass
  - `test_attendance_register_and_card_totals` + `test_score_grid_save_and_workflow` — pass
  - New: `test_republish_preserves_remarks_and_readiness` — pass
  - New: `test_publish_refuses_silent_partial_results` — pass
  - New: `test_published_term_blocks_score_edits` — pass
  - New: `test_promotion_refuses_graduate_for_junior_student` — pass
  - New: `test_guardian_ward_switcher_and_parent_overview` — pass
  - New: `test_subject_delete_and_unmap_guards` — pass
  - New: `test_settings_reject_threshold_gap_and_bad_weights` — pass
  - New: `test_audit_trail_and_csv_exports` — pass
  - New: `test_bulk_student_portal_logins` — pass
  - New: `test_withdraw_hides_results_and_republish_restores` — pass
- Backend restarted and route check confirmed: `/api/secondary/audit/scores`,
  `/api/secondary/exports/students.csv`, `/api/secondary/exports/attendance.csv`
  and `/api/secondary/portal/wards` answer `401` without a token (route exists,
  auth gate working) rather than `404`.
- Live demo check with the demo school admin: readiness returned
  `approved=3, stuck=0, drafts=2, not_started=6, students=26, ready=false,
  published=true`, which is the honest state of the demo data; the student CSV
  exported with a BOM and all columns.

> Note: running the whole suite in one process exhausts the remote database's
> connection slots. This is an environment limit, not a test failure. Run the
> tenant-touching tests individually or point them at a local Postgres.

## Deliberately next

These are not forgotten; they are the next order of work.

### Release 1 remainder
- **CA scheme + grade-boundary editors** in Settings. The backend has
  assessment-scheme endpoints; the grading-scale router needs to be included
  and exposed.
- **Attendance statuses** late / excused, which need a schema and register
  change.
- **SMS confirmation/cost preview/delivery log** before any bulk send.

### Release 2 — run the school day
- Fees ledger: fee schedule per class/term, invoices, part payments, receipts,
  debtors, bursar role, Paystack/Remita, parent balance and pay-now.
- Parent announcements and delivery log; WhatsApp Cloud API where available.
- Admissions/enquiry pipeline and entrance-exam/CBT.
- Timetable and exam timetable.
- Staff attendance/leave/payroll export.

### Release 3 — scale and sell
- Code-split university/secondary and lazy-load AG Grid; target <200 KB gzip
  for the secondary first load (current bundle is ~500 KB gzip).
- PWA shell and read-only offline cache; do not queue score writes until
  conflict handling exists.
- Clear the 120 pre-existing lint errors, starting with `static-components`
  and `set-state-in-effect`.
- Add Playwright smoke tests for enrol → assign → enter → review → publish →
  parent views, plus backend calculation tests in CI.
- Add MFA enrolment to the secondary Account page — the password change and
  first-sign-in gate are in; staff two-factor is not yet offered there.
- Demo-data reconciliation: one complete school story with no 404/401 assets
  and no “40/10” style figures.

## Operational note

The working tree contained two regressions before this batch: the committed
grading engine had been replaced by an incomplete skeleton, and
`students._active_session` called an unimported ORM model. Both were restored
from `HEAD`; without that, publishing and student creation would fail at
runtime.
