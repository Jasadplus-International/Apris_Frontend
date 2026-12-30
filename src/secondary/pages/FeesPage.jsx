import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Badge, Checkbox, Group, NumberInput, Paper, Select, SimpleGrid,
  Stack, Tabs, Text, Textarea, TextInput,
} from '@mantine/core';
import {
  IconCash as Cash,
  IconPlus as Plus,
  IconDeviceFloppy as Save,
  IconCopy as Copy,
  IconTrash as Trash,
  IconReceipt2 as Receipt,
  IconDiscount2 as Discount,
  IconAlertTriangle as AlertTriangle,
  IconCircleCheck as CheckCircle,
  IconRefresh as RefreshCw,
} from '@tabler/icons-react';
import { PageHeader, Button, StatCard, Spinner, Modal } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import styles from './FeesPage.module.css';

const STATUS_LABEL = { paid: 'Paid', part_paid: 'Part-paid', owing: 'Owing', no_fees: 'No fees' };
const STATUS_COLOR = { paid: 'green', part_paid: 'yellow', owing: 'red', no_fees: 'gray' };
const METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'transfer', label: 'Bank transfer' },
  { value: 'pos', label: 'POS' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'waiver', label: 'Waiver' },
  { value: 'other', label: 'Other' },
];
const ADJUSTMENT_KINDS = [
  { value: 'discount', label: 'Discount' },
  { value: 'scholarship', label: 'Scholarship' },
  { value: 'waiver', label: 'Waiver' },
  { value: 'other', label: 'Other' },
];
const ADJUSTMENT_TYPES = [
  { value: 'fixed', label: 'Fixed amount' },
  { value: 'percent', label: 'Percentage of bill' },
];

const ngn = (value) => `₦${Number(value || 0).toLocaleString('en-NG', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
})}`;
const ngnShort = (value) => `₦${Number(value || 0).toLocaleString('en-NG', {
  maximumFractionDigits: 0,
})}`;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Fees & Balances — a termly fee schedule per class arm and a payment ledger.
 * Balances are computed by the server (billed - paid), never stored.
 */
export default function FeesPage() {
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [termId, setTermId] = useState('');
  const [tab, setTab] = useState('schedule');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  // Schedule
  const [classId, setClassId] = useState('');
  const [items, setItems] = useState([]);
  const [scheduleTotal, setScheduleTotal] = useState(0);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyTargets, setCopyTargets] = useState([]);
  const [copyBusy, setCopyBusy] = useState(false);

  // Balances
  const [balanceClassId, setBalanceClassId] = useState('');
  const [balances, setBalances] = useState([]);
  const [balanceSummary, setBalanceSummary] = useState(null);
  const [balanceBusy, setBalanceBusy] = useState(false);
  const [search, setSearch] = useState('');

  // Payments
  const [payRow, setPayRow] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', paid_on: today(), method: 'cash', reference: '', notes: '' });
  const [payBusy, setPayBusy] = useState(false);
  const [historyRow, setHistoryRow] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  // Payments are voided, never deleted: the receipt and the money trail stay.
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidBusy, setVoidBusy] = useState(false);

  // Discounts / scholarships
  const [adjRow, setAdjRow] = useState(null);
  const [adjData, setAdjData] = useState(null);
  const [adjBusy, setAdjBusy] = useState(false);
  const [adjForm, setAdjForm] = useState({
    kind: 'discount', adjustment_type: 'fixed', value: '', reason: '',
  });

  // Approvals
  const [pending, setPending] = useState([]);
  const [pendingBusy, setPendingBusy] = useState(false);
  const [adjAction, setAdjAction] = useState('');
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectBusy, setRejectBusy] = useState(false);

  const loadOptions = useCallback(async () => {
    const [sr, cr] = await Promise.all([
      authFetch(`${API}/api/secondary/sessions`),
      authFetch(`${API}/api/secondary/classes`),
    ]);
    if (cr.ok) setClasses(await cr.json());
    if (sr.ok) {
      const sessions = await sr.json();
      const next = sessions.flatMap((s) => (s.terms || []).map((t) => ({
        ...t, session: s.session_name, session_active: s.is_active,
      }))).sort((a, b) => b.session.localeCompare(a.session) || a.term_number - b.term_number);
      setTerms(next);
      const pick = next.find((t) => t.is_current) || next.find((t) => t.session_active) || next[0];
      if (pick) setTermId(String(pick.id));
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { await loadOptions(); }
      finally { setLoading(false); }
    })();
  }, [loadOptions]);

  // The first class arm is the working default without an effect that sets
  // state on mount; an explicit choice still wins.
  const activeClassId = classId || (classes[0] ? String(classes[0].id) : '');

  const loadSchedule = useCallback(async () => {
    if (!termId || !activeClassId) return;
    const r = await authFetch(`${API}/api/secondary/fees/schedule?term_id=${termId}&class_id=${activeClassId}`);
    if (!r.ok) return;
    const d = await r.json();
    setItems((d.items || []).map((x) => ({ item_name: x.item_name, amount: Number(x.amount) })));
    setScheduleTotal(Number(d.total || 0));
  }, [termId, activeClassId]);

  const loadBalances = useCallback(async () => {
    if (!termId) return;
    setBalanceBusy(true);
    try {
      const params = new URLSearchParams({ term_id: termId });
      if (balanceClassId) params.set('class_id', balanceClassId);
      const r = await authFetch(`${API}/api/secondary/fees/balances?${params.toString()}`);
      if (!r.ok) { setBalances([]); setBalanceSummary(null); return; }
      const d = await r.json();
      setBalances(d.students || []);
      setBalanceSummary(d.summary || null);
    } finally { setBalanceBusy(false); }
  }, [termId, balanceClassId]);

  const loadPending = useCallback(async () => {
    if (!termId) return;
    setPendingBusy(true);
    try {
      const params = new URLSearchParams({ term_id: termId });
      if (balanceClassId) params.set('class_id', balanceClassId);
      const r = await authFetch(`${API}/api/secondary/fees/adjustments/pending?${params.toString()}`);
      setPending(r.ok ? await r.json() : []);
    } finally { setPendingBusy(false); }
  }, [termId, balanceClassId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadSchedule(); }, [loadSchedule]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadBalances(); }, [loadBalances]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadPending(); }, [loadPending]);

  const termData = terms.map((t) => ({
    value: String(t.id),
    label: `${t.session} · Term ${t.term_number}${t.result_published ? ' · published' : ''}`,
  }));
  const classData = classes.map((c) => ({ value: String(c.id), label: c.display_name }));
  const currentClass = classes.find((c) => String(c.id) === activeClassId);
  const copyCandidates = classes.filter((c) => currentClass
    && c.class_level === currentClass.class_level && String(c.id) !== activeClassId);

  const total = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const addItem = () => setItems((rows) => [...rows, { item_name: '', amount: 0 }]);
  const updateItem = (index, patch) => setItems((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const removeItem = (index) => setItems((rows) => rows.filter((_, i) => i !== index));

  const saveSchedule = async () => {
    if (!termId || !activeClassId || scheduleBusy) return;
    const clean = items.filter((i) => i.item_name.trim());
    if (!clean.length && !window.confirm('This will clear the fee schedule for this class arm. Continue?')) return;
    setScheduleBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/schedule`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term_id: termId, class_id: activeClassId,
          items: clean.map((i) => ({ item_name: i.item_name.trim(), amount: Number(i.amount) || 0 })),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Saving the fee schedule failed.' }); return; }
      setItems((d.items || []).map((x) => ({ item_name: x.item_name, amount: Number(x.amount) })));
      setScheduleTotal(Number(d.total || 0));
      setBanner({ kind: 'ok', text: `Fee schedule saved for ${d.class_name}.` });
      loadBalances();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setScheduleBusy(false); }
  };

  const openCopy = () => {
    setCopyTargets(copyCandidates.map((c) => String(c.id)));
    setCopyOpen(true);
  };

  const doCopy = async () => {
    if (!copyOpen || copyBusy) return;
    setCopyBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/schedule/copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term_id: termId, class_id: activeClassId, target_class_ids: copyTargets }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Copy failed.' }); return; }
      setCopyOpen(false);
      setBanner({ kind: 'ok', text: `Copied to ${d.copied_to} class arm(s).` });
      loadBalances();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setCopyBusy(false); }
  };

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return balances;
    return balances.filter((b) => b.name.toLowerCase().includes(needle)
      || (b.admission_number || '').toLowerCase().includes(needle)
      || b.class_name.toLowerCase().includes(needle));
  }, [balances, search]);

  const openPayment = (row) => {
    setPayRow(row);
    setPayForm({
      amount: row.outstanding > 0 ? row.outstanding : '',
      paid_on: today(), method: 'cash', reference: '', notes: '',
    });
  };

  const savePayment = async () => {
    if (!payRow || payBusy) return;
    if (!Number(payForm.amount)) { setBanner({ kind: 'err', text: 'Enter a payment amount.' }); return; }
    setPayBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: payRow.student_id, term_id: termId,
          amount: Number(payForm.amount), paid_on: payForm.paid_on,
          method: payForm.method, reference: payForm.reference, notes: payForm.notes,
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Recording the payment failed.' }); return; }
      setPayRow(null);
      setBanner({
        kind: 'ok',
        text: `Payment ${d.receipt_no} recorded for ${payRow.name}.`
          + (d.balance ? ` Outstanding balance: ${ngn(d.balance.outstanding)}.` : ''),
      });
      await loadBalances();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setPayBusy(false); }
  };

  const openHistory = async (row) => {
    setHistoryRow(row);
    setHistoryBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/payments?term_id=${termId}&student_id=${row.student_id}`);
      setHistory(r.ok ? await r.json() : []);
    } finally { setHistoryBusy(false); }
  };

  const openVoid = (payment) => {
    setVoidTarget(payment);
    setVoidReason('');
  };

  const voidPayment = async () => {
    if (!voidTarget || voidBusy) return;
    if (voidReason.trim().length < 3) {
      setBanner({ kind: 'err', text: 'Give a reason for voiding this payment (at least 3 characters).' });
      return;
    }
    setVoidBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/payments/${voidTarget.id}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: voidReason.trim() }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Voiding the payment failed.' }); return; }
      setBanner({
        kind: 'ok',
        text: `Payment ${voidTarget.receipt_no} voided (${ngn(voidTarget.amount)}). `
          + 'The receipt stays on file and the balance has been recalculated.',
      });
      setVoidTarget(null);
      await openHistory(historyRow);
      await loadBalances();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setVoidBusy(false); }
  };

  const loadAdjustments = async (studentId) => {
    if (!termId || !studentId) return;
    const r = await authFetch(`${API}/api/secondary/fees/adjustments?term_id=${termId}&student_id=${studentId}`);
    if (!r.ok) return;
    const d = await r.json();
    setAdjData(d);
    if (d.balance) setAdjRow(d.balance);
  };

  const openAdjust = async (row) => {
    setAdjRow(row);
    setAdjData(null);
    setAdjForm({ kind: 'discount', adjustment_type: 'fixed', value: '', reason: '' });
    await loadAdjustments(row.student_id);
  };

  const addAdjustment = async () => {
    if (!adjRow || adjBusy) return;
    if (!Number(adjForm.value)) { setBanner({ kind: 'err', text: 'Enter a discount value.' }); return; }
    setAdjBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/adjustments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: adjRow.student_id, term_id: termId,
          kind: adjForm.kind, adjustment_type: adjForm.adjustment_type,
          value: Number(adjForm.value), reason: adjForm.reason,
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Adding the discount failed.' }); return; }
      setAdjForm({ kind: 'discount', adjustment_type: 'fixed', value: '', reason: '' });
      await loadAdjustments(adjRow.student_id);
      await loadBalances();
      await loadPending();
      setBanner({
        kind: 'ok',
        text: d?.status === 'pending'
          ? 'Discount submitted for approval. It will affect the balance once a different administrator approves it.'
          : 'Discount applied and the balance recalculated.',
      });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setAdjBusy(false); }
  };

  const removeAdjustment = async (adjustment) => {
    if (!window.confirm('Remove this discount? The balance will be recalculated.')) return;
    const r = await authFetch(`${API}/api/secondary/fees/adjustments/${adjustment.id}`, { method: 'DELETE' });
    const d = await r.json().catch(() => null);
    if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Removing the discount failed.' }); return; }
    await loadAdjustments(adjRow.student_id);
    await loadBalances();
    await loadPending();
    setBanner({ kind: 'ok', text: 'Discount removed and the balance recalculated.' });
  };

  const approveAdjustment = async (row) => {
    if (adjAction) return;
    setAdjAction(row.id);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/adjustments/${row.id}/approve`, {
        method: 'POST',
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Approval failed.' }); return; }
      setBanner({ kind: 'ok', text: `Discount for ${row.student} approved; the balance is updated.` });
      await Promise.all([loadPending(), loadBalances()]);
      if (adjRow) await loadAdjustments(adjRow.student_id);
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setAdjAction(''); }
  };

  const openReject = (row) => {
    setRejectRow(row);
    setRejectReason('');
  };

  const rejectAdjustment = async () => {
    if (!rejectRow || rejectBusy) return;
    setRejectBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/fees/adjustments/${rejectRow.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Rejection failed.' }); return; }
      setBanner({ kind: 'ok', text: `Discount for ${rejectRow.student} rejected.` });
      setRejectRow(null);
      await Promise.all([loadPending(), loadBalances()]);
      if (adjRow) await loadAdjustments(adjRow.student_id);
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setRejectBusy(false); }
  };

  if (loading) return <Spinner label="Loading fees…" />;

  return (
    <div>
      <PageHeader
        title="Fees & Balances"
        subtitle="Set a termly fee schedule per class arm, record payments, and see every student's balance."
      />

      {banner && (
        <Alert color={banner.kind === 'ok' ? 'green' : 'red'} variant="light" radius="md" mb="md"
          icon={banner.kind === 'ok' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
          withCloseButton onClose={() => setBanner(null)}>
          <Text size="sm">{banner.text}</Text>
        </Alert>
      )}

      <Paper className={styles.toolbar}>
        <Select
          label="Term"
          data={termData}
          value={termId || null}
          onChange={(value) => setTermId(value || '')}
          searchable
          w={320}
        />
        <Text size="xs" c="dimmed">
          A student&apos;s balance is the fee schedule for their class arm minus every payment recorded for the term.
        </Text>
      </Paper>

      <Tabs value={tab} onChange={(value) => setTab(value || 'schedule')} mt="md">
        <Tabs.List>
          <Tabs.Tab value="schedule" leftSection={<Receipt size={15} />}>Fee schedule</Tabs.Tab>
          <Tabs.Tab value="balances" leftSection={<Cash size={15} />}>Student balances</Tabs.Tab>
          <Tabs.Tab value="approvals" leftSection={<CheckCircle size={15} />}>
            Approvals{pending.length ? ` (${pending.length})` : ''}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="schedule" pt="md">
          <Paper className={styles.panel}>
            <div className={styles.panelHead}>
              <Select
                label="Class arm"
                data={classData}
                value={activeClassId || null}
                onChange={(value) => setClassId(value || '')}
                searchable
                w={260}
              />
              <Group gap="sm">
                <Button variant="ghost" icon={Copy} onClick={openCopy}
                  disabled={!items.length || !copyCandidates.length}>
                  Copy to other arms
                </Button>
                <Button icon={Save} onClick={saveSchedule} loading={scheduleBusy}>
                  Save schedule
                </Button>
              </Group>
            </div>

            {!activeClassId ? (
              <Alert color="gray" variant="light" radius="md">Choose a class arm to edit its schedule.</Alert>
            ) : items.length === 0 ? (
              <Alert color="gray" variant="light" radius="md" icon={<Receipt size={16} />}>
                <Text size="sm">
                  No fee items for {currentClass?.display_name} this term. Add tuition, books, or any other
                  charge, then save. Students in this arm will be billed the total.
                </Text>
              </Alert>
            ) : (
              <div className={styles.scroll}>
                <table className={`ledger ${styles.table}`}>
                  <thead>
                    <tr>
                      <th>Fee item</th>
                      <th className={styles.num}>Amount</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <TextInput
                            aria-label={`Fee item ${index + 1}`}
                            placeholder="e.g. Tuition"
                            value={item.item_name}
                            maxLength={80}
                            onChange={(e) => updateItem(index, { item_name: e.currentTarget.value })}
                          />
                        </td>
                        <td className={styles.num}>
                          <NumberInput
                            aria-label={`Amount for item ${index + 1}`}
                            value={item.amount}
                            min={0}
                            decimalScale={2}
                            thousandSeparator=","
                            prefix="₦"
                            onChange={(value) => updateItem(index, { amount: value })}
                            w={170}
                          />
                        </td>
                        <td className={styles.num}>
                          <button type="button" className={styles.remove}
                            onClick={() => removeItem(index)} aria-label="Remove fee item">
                            <Trash size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td><b>Total per student</b></td>
                      <td className={`${styles.num} ${styles.total}`}>{ngn(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            <Group mt="md">
              <Button variant="ghost" icon={Plus} onClick={addItem}>Add fee item</Button>
              {scheduleTotal > 0 && (
                <Text size="xs" c="dimmed">Saved total: {ngn(scheduleTotal)} per student.</Text>
              )}
            </Group>
          </Paper>
        </Tabs.Panel>

        <Tabs.Panel value="balances" pt="md">
          <Paper className={styles.panel}>
            <div className={styles.panelHead}>
              <Select
                label="Class arm"
                placeholder="All class arms"
                data={classData}
                value={balanceClassId || null}
                onChange={(value) => setBalanceClassId(value || '')}
                clearable
                searchable
                w={260}
              />
              <TextInput
                label="Search"
                placeholder="Name or admission number"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
                w={260}
              />
            </div>

            {balanceSummary && (
              <SimpleGrid cols={{ base: 2, md: 5 }} spacing="md" mb="md">
                <StatCard label="Billed" value={ngnShort(balanceSummary.billed)}
                  note={`Before discounts ${ngnShort(balanceSummary.gross_billed)}`} />
                <StatCard label="Discounts" value={ngnShort(balanceSummary.discounts)}
                  note="Scholarships & waivers" />
                <StatCard label="Paid" value={ngnShort(balanceSummary.paid)}
                  note={`${balanceSummary.students} students`} />
                <StatCard label="Outstanding" value={ngnShort(balanceSummary.outstanding)} accent />
                <StatCard label="Owing" value={balanceSummary.owing + balanceSummary.part_paid}
                  note={`${balanceSummary.part_paid} part-paid`} />
              </SimpleGrid>
            )}

            {balanceSummary && balanceSummary.billed === 0 && (
              <Alert color="gray" variant="light" radius="md" mb="md" icon={<AlertTriangle size={16} />}>
                <Text size="sm">
                  No fee schedule is set for this term/class, so balances are zero. Set one on the
                  Fee schedule tab first.
                </Text>
              </Alert>
            )}

            {balanceBusy ? <Spinner label="Checking balances…" /> : (
              <div className={styles.scroll}>
                <table className={`ledger ${styles.table} ${styles.balanceTable}`}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Class</th>
                      <th className={styles.num}>Billed</th>
                      <th className={styles.num}>Discount</th>
                      <th className={styles.num}>Paid</th>
                      <th className={styles.num}>Balance</th>
                      <th>Status</th>
                      <th>Guardian contact</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={8} className={styles.emptyCell}>No students match this view.</td>
                      </tr>
                    ) : filtered.map((row) => (
                      <tr key={row.student_id}>
                        <td>
                          <div className={styles.student}>{row.name}</div>
                          <div className={styles.mono}>{row.admission_number}</div>
                        </td>
                        <td className={styles.nowrap}>{row.class_name}</td>
                        <td className={styles.num} title={`Gross ${ngn(row.gross_billed)}`}>
                          {ngn(row.billed)}
                        </td>
                        <td className={`${styles.num} ${row.discount_total > 0 ? styles.discount : ''}`}>
                          {row.discount_total > 0 ? `−${ngn(row.discount_total)}` : '—'}
                        </td>
                        <td className={styles.num}>{ngn(row.paid)}</td>
                        <td className={`${styles.num} ${row.outstanding > 0 ? styles.owing : ''}`}>
                          {row.outstanding > 0 ? ngn(row.outstanding) : row.credit > 0 ? `Credit ${ngn(row.credit)}` : ngn(0)}
                        </td>
                        <td>
                          <Badge
                            color={row.gross_billed > 0 && row.billed === 0 ? 'green' : (STATUS_COLOR[row.status] || 'gray')}
                            variant="light" radius="xl" size="sm"
                          >
                            {row.gross_billed > 0 && row.billed === 0
                              ? 'Waived'
                              : (STATUS_LABEL[row.status] || row.status)}
                          </Badge>
                        </td>
                        <td className={styles.contact}>
                          {row.guardian_phone || row.guardian_email || '—'}
                        </td>
                        <td>
                          <span className={styles.actions}>
                            <button type="button" className={styles.action}
                              onClick={() => openPayment(row)}>Payment</button>
                            <button type="button" className={styles.action}
                              onClick={() => openAdjust(row)}>Discount</button>
                            <button type="button" className={styles.action}
                              onClick={() => openHistory(row)}>History</button>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Paper>
        </Tabs.Panel>

        <Tabs.Panel value="approvals" pt="md">
          <Paper className={styles.panel}>
            <div className={styles.panelHead}>
              <div>
                <Text fw={600}>Discounts awaiting approval</Text>
                <Text size="xs" c="dimmed">
                  A discount above the school's threshold needs a different administrator.
                  Pending discounts do not affect balances.
                </Text>
              </div>
              <Button variant="ghost" icon={RefreshCw} onClick={loadPending} loading={pendingBusy}>
                Refresh
              </Button>
            </div>

            {pendingBusy ? <Spinner label="Loading approvals…" /> : pending.length === 0 ? (
              <Alert color="green" variant="light" radius="md" icon={<CheckCircle size={16} />}>
                <Text size="sm">No discounts are awaiting approval.</Text>
              </Alert>
            ) : (
              <div className={styles.scroll}>
                <table className={`ledger ${styles.table} ${styles.approvalTable}`}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Class</th>
                      <th>Discount</th>
                      <th className={styles.num}>Would apply</th>
                      <th>Reason</th>
                      <th>Requested by</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className={styles.student}>{row.student}</div>
                          <div className={styles.mono}>{row.admission_number}</div>
                        </td>
                        <td className={styles.nowrap}>{row.class_name}</td>
                        <td className={styles.nowrap}>
                          {row.kind} · {row.adjustment_type === 'percent'
                            ? `${Number(row.value)}%`
                            : ngn(row.value)}
                        </td>
                        <td className={styles.num}>{ngn(row.proposed)}</td>
                        <td className={styles.muted}>{row.reason || '—'}</td>
                        <td className={styles.mono}>{row.created_by || '—'}</td>
                        <td>
                          <span className={styles.actions}>
                            {row.can_approve ? (
                              <>
                                <button type="button" className={`${styles.action} ${styles.approve}`}
                                  onClick={() => approveAdjustment(row)} disabled={!!adjAction}>
                                  {adjAction === row.id ? 'Approving…' : 'Approve'}
                                </button>
                                <button type="button" className={`${styles.action} ${styles.reject}`}
                                  onClick={() => openReject(row)}>Reject</button>
                              </>
                            ) : (
                              <>
                                <span className={styles.waiting}>Waiting for another admin</span>
                                <button type="button" className={`${styles.action} ${styles.reject}`}
                                  onClick={() => openReject(row)}>Withdraw</button>
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Paper>
        </Tabs.Panel>
      </Tabs>

      {/* ---------------- copy schedule ---------------- */}
      <Modal open={copyOpen} onClose={() => { if (!copyBusy) setCopyOpen(false); }}
        title={`Copy schedule — ${currentClass?.display_name || ''}`}>
        <Stack gap="md">
          <Text size="sm">
            Copy this schedule to other arms at the same level. Their existing schedules will be replaced.
          </Text>
          {copyCandidates.length === 0 ? (
            <Alert color="gray" variant="light" radius="md">There are no other arms at this level.</Alert>
          ) : (
            <Stack gap={6}>
              {copyCandidates.map((c) => (
                <Checkbox
                  key={c.id}
                  label={c.display_name}
                  checked={copyTargets.includes(String(c.id))}
                  onChange={(e) => setCopyTargets((current) => (
                    e.currentTarget.checked
                      ? [...current, String(c.id)]
                      : current.filter((id) => id !== String(c.id))
                  ))}
                />
              ))}
            </Stack>
          )}
          <Group justify="flex-end">
            <Button variant="ghost" onClick={() => setCopyOpen(false)} disabled={copyBusy}>Cancel</Button>
            <Button icon={Copy} onClick={doCopy} loading={copyBusy} disabled={!copyTargets.length}>
              Copy schedule
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* ---------------- reject / withdraw discount ---------------- */}
      <Modal open={!!rejectRow} onClose={() => { if (!rejectBusy) setRejectRow(null); }}
        title={`Reject discount — ${rejectRow?.student || ''}`}>
        {rejectRow && (
          <Stack gap="md">
            <Alert color="yellow" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
              <Text size="sm">
                {rejectRow.kind} of {rejectRow.adjustment_type === 'percent'
                  ? `${Number(rejectRow.value)}%`
                  : ngn(rejectRow.value)} for {rejectRow.student} will be rejected.
                It does not affect the balance.
              </Text>
            </Alert>
            <Textarea
              label="Reason (optional)"
              value={rejectReason}
              maxLength={200}
              minRows={2}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <Group justify="flex-end">
              <Button variant="ghost" onClick={() => setRejectRow(null)} disabled={rejectBusy}>
                Cancel
              </Button>
              <Button variant="danger" onClick={rejectAdjustment} loading={rejectBusy}>
                Reject discount
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>

      {/* ---------------- discounts / scholarships ---------------- */}
      <Modal open={!!adjRow} onClose={() => { if (!adjBusy) setAdjRow(null); }}
        title={`Discounts — ${adjRow?.name || ''}`} wide>
        {adjRow && (
          <Stack gap="md">
            <Alert color="gray" variant="light" radius="md">
              <Text size="sm">
                Gross <b>{ngn((adjData?.balance || adjRow).gross_billed)}</b> · Discounts{' '}
                <b>{ngn((adjData?.balance || adjRow).discount_total)}</b> · Billed{' '}
                <b>{ngn((adjData?.balance || adjRow).billed)}</b> · Paid{' '}
                <b>{ngn((adjData?.balance || adjRow).paid)}</b> · Outstanding{' '}
                <b>{ngn((adjData?.balance || adjRow).outstanding)}</b>
              </Text>
            </Alert>

            <div>
              <Text size="sm" fw={600} mb={6}>Recorded discounts</Text>
              {!adjData ? <Spinner label="Loading discounts…" /> : adjData.adjustments.length === 0 ? (
                <Text size="sm" c="dimmed">No discounts or scholarships recorded for this student.</Text>
              ) : (
                <div className={styles.scroll}>
                  <table className={`ledger ${styles.table} ${styles.adjustTable}`}>
                    <thead>
                      <tr>
                        <th>Kind</th>
                        <th>Type</th>
                        <th className={styles.num}>Value</th>
                        <th>Status</th>
                        <th className={styles.num}>Applied</th>
                        <th>Reason</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {adjData.adjustments.map((a) => (
                        <tr key={a.id}>
                          <td className={styles.nowrap}>{a.kind}</td>
                          <td className={styles.nowrap}>
                            {a.adjustment_type === 'percent' ? 'Percentage' : 'Fixed'}
                          </td>
                          <td className={styles.num}>
                            {a.adjustment_type === 'percent' ? `${Number(a.value)}%` : ngn(a.value)}
                          </td>
                          <td>
                            <Badge
                              color={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : 'yellow'}
                              variant="light" radius="xl" size="sm"
                            >
                              {a.status === 'approved' ? 'Approved' : a.status === 'rejected' ? 'Rejected' : 'Pending'}
                            </Badge>
                          </td>
                          <td className={`${styles.num} ${styles.discount}`}>
                            {a.status === 'approved' ? ngn(a.applied)
                              : a.status === 'pending' ? `would ${ngn(a.proposed)}` : '—'}
                          </td>
                          <td className={styles.muted}>
                            {a.reason || '—'}
                            {a.status === 'rejected' && a.reject_reason ? ` · ${a.reject_reason}` : ''}
                          </td>
                          <td className={styles.num}>
                            {a.status === 'pending' && a.can_approve && (
                              <>
                                <button type="button" className={`${styles.action} ${styles.approve}`}
                                  onClick={() => approveAdjustment({ ...a, student: adjRow.name })}>
                                  Approve
                                </button>
                                <button type="button" className={`${styles.action} ${styles.reject}`}
                                  onClick={() => openReject({ ...a, student: adjRow.name })}>
                                  Reject
                                </button>
                              </>
                            )}
                            {a.status === 'pending' && !a.can_approve && (
                              <>
                                <span className={styles.waiting}>Awaiting another admin</span>
                                <button type="button" className={`${styles.action} ${styles.reject}`}
                                  onClick={() => openReject({ ...a, student: adjRow.name })}>
                                  Withdraw
                                </button>
                              </>
                            )}
                            {a.status !== 'pending' && a.can_delete && (
                              <button type="button" className={styles.remove}
                                onClick={() => removeAdjustment(a)} aria-label="Remove discount">
                                <Trash size={15} />
                              </button>
                            )}
                            {a.status !== 'pending' && !a.can_delete && (
                              <span className={styles.waiting}
                                title="An approved discount must be removed by a different administrator">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <Paper withBorder p="md" radius="md">
              <Text size="sm" fw={600} mb="sm">Add a discount or scholarship</Text>
              <Group grow align="flex-end" gap="sm">
                <Select
                  label="Kind"
                  data={ADJUSTMENT_KINDS}
                  value={adjForm.kind}
                  onChange={(value) => setAdjForm({ ...adjForm, kind: value || 'discount' })}
                />
                <Select
                  label="Type"
                  data={ADJUSTMENT_TYPES}
                  value={adjForm.adjustment_type}
                  onChange={(value) => setAdjForm({
                    ...adjForm, adjustment_type: value || 'fixed', value: '',
                  })}
                />
                <NumberInput
                  label={adjForm.adjustment_type === 'percent' ? 'Percentage' : 'Amount'}
                  value={adjForm.value}
                  onChange={(value) => setAdjForm({ ...adjForm, value })}
                  min={0.01}
                  max={adjForm.adjustment_type === 'percent' ? 100 : undefined}
                  decimalScale={2}
                  thousandSeparator=","
                  prefix={adjForm.adjustment_type === 'percent' ? undefined : '₦'}
                  suffix={adjForm.adjustment_type === 'percent' ? '%' : undefined}
                />
              </Group>
              <TextInput
                label="Reason"
                placeholder="e.g. Staff child discount, scholarship award"
                value={adjForm.reason}
                maxLength={160}
                mt="sm"
                onChange={(e) => setAdjForm({ ...adjForm, reason: e.currentTarget.value })}
              />
              <Group justify="flex-end" mt="sm">
                <Button icon={Discount} onClick={addAdjustment} loading={adjBusy}>
                  Add discount
                </Button>
              </Group>
            </Paper>
          </Stack>
        )}
      </Modal>

      {/* ---------------- record payment ---------------- */}
      <Modal open={!!payRow} onClose={() => { if (!payBusy) setPayRow(null); }}
        title={`Record payment — ${payRow?.name || ''}`}>
        {payRow && (
          <Stack gap="md">
            <Alert color="gray" variant="light" radius="md">
              <Text size="sm">
                Billed <b>{ngn(payRow.billed)}</b> · Paid <b>{ngn(payRow.paid)}</b> · Outstanding{' '}
                <b>{ngn(payRow.outstanding)}</b>
              </Text>
              {payRow.discount_total > 0 && (
                <Text size="xs" c="dimmed" mt={4}>
                  Before discounts {ngn(payRow.gross_billed)} · discount/scholarship{' '}
                  {ngn(payRow.discount_total)}
                </Text>
              )}
            </Alert>
            <NumberInput
              label="Amount received"
              value={payForm.amount}
              onChange={(value) => setPayForm({ ...payForm, amount: value })}
              min={0.01}
              decimalScale={2}
              thousandSeparator=","
              prefix="₦"
              required
            />
            <TextInput
              label="Payment date"
              type="date"
              value={payForm.paid_on}
              onChange={(e) => setPayForm({ ...payForm, paid_on: e.currentTarget.value })}
            />
            <Select
              label="Method"
              data={METHODS}
              value={payForm.method}
              onChange={(value) => setPayForm({ ...payForm, method: value || 'cash' })}
            />
            <TextInput
              label="Reference"
              placeholder="Bank teller, transfer reference, receipt book…"
              value={payForm.reference}
              maxLength={120}
              onChange={(e) => setPayForm({ ...payForm, reference: e.currentTarget.value })}
            />
            <Textarea
              label="Notes"
              value={payForm.notes}
              maxLength={300}
              minRows={2}
              onChange={(e) => setPayForm({ ...payForm, notes: e.currentTarget.value })}
            />
            <Group justify="flex-end">
              <Button variant="ghost" onClick={() => setPayRow(null)} disabled={payBusy}>Cancel</Button>
              <Button icon={Cash} onClick={savePayment} loading={payBusy}>Record payment</Button>
            </Group>
          </Stack>
        )}
      </Modal>

      {/* ---------------- payment history ---------------- */}
      <Modal open={!!historyRow} onClose={() => setHistoryRow(null)}
        title={`Payments — ${historyRow?.name || ''}`} wide>
        {historyBusy ? <Spinner label="Loading payments…" /> : history.length === 0 ? (
          <Text size="sm" c="dimmed">No payments recorded for this student in this term.</Text>
        ) : (
          <div className={styles.scroll}>
            <table className={`ledger ${styles.table}`}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th className={styles.num}>Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((p) => {
                  const isVoid = Boolean(p.voided_at);
                  return (
                    <tr key={p.id} className={isVoid ? styles.voidRow : undefined}>
                      <td className={styles.nowrap}>{p.paid_on}</td>
                      <td className={styles.mono}>{p.receipt_no}</td>
                      <td>{p.method}</td>
                      <td className={styles.muted}>
                        {p.reference || '—'}
                        {isVoid && (
                          <div className={styles.voidNote}>
                            Voided{p.voided_by_name ? ` by ${p.voided_by_name}` : ''}: {p.void_reason || 'no reason recorded'}
                          </div>
                        )}
                      </td>
                      <td className={`${styles.num} ${isVoid ? styles.voidAmount : ''}`}>{ngn(p.amount)}</td>
                      <td className={styles.num}>
                        {isVoid ? (
                          <Badge color="gray" variant="light" size="sm">voided</Badge>
                        ) : (
                          <button type="button" className={styles.remove}
                            onClick={() => openVoid(p)} aria-label="Void payment" title="Void this payment">
                            <Trash size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* ---------------- void payment (never delete) ---------------- */}
      <Modal
        open={!!voidTarget}
        onClose={() => { if (!voidBusy) setVoidTarget(null); }}
        title={`Void payment ${voidTarget?.receipt_no || ''}`}
      >
        <Stack gap="md">
          <Alert color="yellow" variant="light" radius="md" icon={<AlertTriangle size={16} />}>
            <Text size="sm">
              {voidTarget ? ngn(voidTarget.amount) : ''} will stop counting towards the student&apos;s
              balance. The payment and its receipt number stay on file, marked as void, with your name
              and reason.
            </Text>
          </Alert>
          <Textarea
            label="Reason for voiding"
            placeholder="e.g. Receipt issued twice; bank transfer reversed…"
            value={voidReason}
            minRows={3}
            maxLength={300}
            required
            onChange={(e) => setVoidReason(e.currentTarget.value)}
          />
          <Group justify="flex-end">
            <Button variant="ghost" onClick={() => setVoidTarget(null)} disabled={voidBusy}>Cancel</Button>
            <Button variant="danger" icon={Trash} onClick={voidPayment} loading={voidBusy}
              disabled={voidReason.trim().length < 3}>
              Void payment
            </Button>
          </Group>
        </Stack>
      </Modal>
    </div>
  );
}
