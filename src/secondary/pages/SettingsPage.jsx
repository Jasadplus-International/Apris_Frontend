import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Checkbox, Group, NumberInput, Paper, Select, SimpleGrid, Text, Textarea, TextInput,
} from '@mantine/core';
import {
  IconAdjustments as Settings2, IconCircleCheck as CheckCircle2,
  IconAlertTriangle as AlertTriangle, IconUpload as Upload,
  IconTrash as Trash, IconPhoto as Photo,
} from '@tabler/icons-react';
import { PageHeader, Button, Spinner } from '../../components/ui';
import { API, authFetch } from '../../lib/api';
import { refreshInstitution } from '../../lib/useInstitution';
import classes from './SettingsPage.module.css';

function Label({ children }) {
  return <label className={classes.fieldLabel}>{children}</label>;
}

/**
 * Settings — the school's calculation and ranking configuration.
 * The report-card engine reads exactly these values.
 */
export default function SettingsPage({ myRole }) {
  const isAdmin = myRole === 'SchoolAdmin';
  const [st, setSt] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [brandForm, setBrandForm] = useState({ display_name: '', caps_name: '', motto: '' });
  const [logoUrl, setLogoUrl] = useState(null);
  const [brandBusy, setBrandBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);

  const loadLogo = useCallback(async () => {
    // The effective logo: DB branding first, then the profile logo file.
    const lr = await authFetch(`${API}/api/institution/logo`);
    if (!lr.ok) {
      setLogoUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
      return;
    }
    const blob = await lr.blob();
    if (!blob.size) return;
    const url = URL.createObjectURL(blob);
    setLogoUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return url; });
  }, []);

  const load = useCallback(async () => {
    const r = await authFetch(`${API}/api/secondary/settings`);
    if (r.ok) {
      const d = await r.json();
      setSt(d);
      setForm({
        position_scope: d.position_scope || 'arm',
        rank_method: d.rank_method || 'competition',
        cumulative_method: d.cumulative_method || 'equal_mean',
        w1: Math.round((d.cumulative_weights?.['1'] ?? 0.2) * 100),
        w2: Math.round((d.cumulative_weights?.['2'] ?? 0.3) * 100),
        w3: Math.round((d.cumulative_weights?.['3'] ?? 0.5) * 100),
        promoted_at: d.promotion?.promoted_at ?? 50,
        trial_min: d.promotion?.trial_min ?? 46,
        repeat_below: d.promotion?.repeat_below ?? 45,
        core_pass_at: d.promotion?.core_pass_at ?? 50,
        core_subjects: (d.promotion?.core_subjects || []).join(', '),
        admission_prefix: d.admission_prefix || 'ADM',
        absence_policy: d.absence_policy || 'A student recorded Absent for a subject has every missing assessment component counted as zero.',
        exemption_policy: d.exemption_policy || 'An Exempt subject is omitted from the student\u2019s average, position and promotion verdict.',
        status_policy_approved: d.status_policy_approved === true,
        attendance_required_pct: d.attendance_required_pct ?? 90,
        school_phone: d.school_phone || '',
        school_email: d.school_email || '',
        school_address: d.school_address || '',
        discount_approval_amount: d.discount_approval_amount ?? 50000,
        discount_approval_percent: d.discount_approval_percent ?? 50,
      });
    }
    const br = await authFetch(`${API}/api/secondary/settings/branding`);
    if (br.ok) {
      const b = await br.json();
      setBrandForm({
        display_name: b.display_name || '',
        caps_name: b.caps_name || '',
        motto: b.motto || '',
      });
    }
    await loadLogo();
  }, [loadLogo]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const wTotal = [form.w1, form.w2, form.w3].reduce((a, b) => a + (Number(b) || 0), 0);
    if (form.cumulative_method === 'weighted' && wTotal !== 100) {
      setBanner({ kind: 'err', text: `The term weights total ${wTotal}% — they must total exactly 100%.` });
      return;
    }
    const promotedAt = Number(form.promoted_at);
    const trialMin = Number(form.trial_min);
    const repeatBelow = Number(form.repeat_below);
    if (![promotedAt, trialMin, repeatBelow].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) {
      setBanner({ kind: 'err', text: 'Promotion thresholds must be numbers between 0 and 100.' });
      return;
    }
    if (!(repeatBelow < trialMin && trialMin < promotedAt)) {
      setBanner({ kind: 'err', text: 'Thresholds must run repeat below trial below promotion — otherwise an average can fall into a gap with no verdict.' });
      return;
    }
    if (!form.core_subjects.trim()) {
      setBanner({ kind: 'err', text: 'List at least one core subject.' });
      return;
    }
    if (form.status_policy_approved
      && (!form.absence_policy.trim() || !form.exemption_policy.trim())) {
      setBanner({ kind: 'err', text: 'Write both Absent and Exempt rules before approving them.' });
      return;
    }
    setBusy(true); setBanner(null);
    try {
      const payload = {
        position_scope: form.position_scope,
        rank_method: form.rank_method,
        cumulative_method: form.cumulative_method,
        ...(form.cumulative_method === 'weighted' ? {
          cumulative_weights: {
            1: Number(form.w1) || 0,
            2: Number(form.w2) || 0,
            3: Number(form.w3) || 0,
          },
        } : {}),
        promotion: {
          promoted_at: Number(form.promoted_at), trial_min: Number(form.trial_min),
          repeat_below: Number(form.repeat_below), core_pass_at: Number(form.core_pass_at),
          core_subjects: form.core_subjects.split(',').map((x) => x.trim()).filter(Boolean),
        },
        admission_prefix: form.admission_prefix,
        absence_policy: form.absence_policy.trim(),
        exemption_policy: form.exemption_policy.trim(),
        status_policy_approved: !!form.status_policy_approved,
        attendance_required_pct: form.attendance_required_pct,
        school_phone: form.school_phone.trim(),
        school_email: form.school_email.trim(),
        school_address: form.school_address.trim(),
        discount_approval_amount: Number(form.discount_approval_amount) || 0,
        discount_approval_percent: Number(form.discount_approval_percent) || 0,
      };
      const r = await authFetch(`${API}/api/secondary/settings`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) setBanner({ kind: 'err', text: d?.detail || 'Saving failed.' });
      else { setBanner({ kind: 'ok', text: 'Settings saved — the report cards apply them from the next publish.' }); setSt(d.settings); }
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBusy(false); }
  };

  const saveBranding = async () => {
    if (!isAdmin || brandBusy) return;
    if (!brandForm.display_name.trim()) {
      setBanner({ kind: 'err', text: 'Enter the school name.' });
      return;
    }
    setBrandBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/settings/branding`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: brandForm.display_name.trim(),
          caps_name: brandForm.caps_name.trim(),
          motto: brandForm.motto.trim(),
        }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Saving the school identity failed.' }); return; }
      setBrandForm({
        display_name: d.display_name || '',
        caps_name: d.caps_name || '',
        motto: d.motto || '',
      });
      setBanner({ kind: 'ok', text: 'School identity saved — the sidebar and report cards use it.' });
      refreshInstitution();
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setBrandBusy(false); }
  };

  const uploadLogo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !isAdmin || logoBusy) return;
    setLogoBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await authFetch(`${API}/api/secondary/settings/logo`, {
        method: 'PUT', body: fd,
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) { setBanner({ kind: 'err', text: d?.detail || 'Upload failed.' }); return; }
      await loadLogo();
      refreshInstitution();
      setBanner({ kind: 'ok', text: 'School logo updated.' });
    } catch {
      setBanner({ kind: 'err', text: 'Could not reach the server.' });
    } finally { setLogoBusy(false); }
  };

  const removeLogo = async () => {
    if (!isAdmin || logoBusy) return;
    setLogoBusy(true);
    try {
      const r = await authFetch(`${API}/api/secondary/settings/logo`, { method: 'DELETE' });
      if (!r.ok) {
        const d = await r.json().catch(() => null);
        setBanner({ kind: 'err', text: d?.detail || 'Removing the logo failed.' });
        return;
      }
      await loadLogo();
      refreshInstitution();
      setBanner({ kind: 'ok', text: 'School logo removed.' });
    } finally { setLogoBusy(false); }
  };

  if (!st || !form) return <Spinner label="Loading settings…" />;
  const weightTotal = [form.w1, form.w2, form.w3].reduce((a, b) => a + (Number(b) || 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Administration · Settings"
        title="Settings"
        subtitle="Ranking, cumulative averages and promotion thresholds — applied by the engine at publish time."
      />

      {banner && (
        <Alert
          mb="md"
          radius="md"
          variant="light"
          color={banner.kind === 'ok' ? 'green' : 'red'}
          icon={banner.kind === 'ok' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          withCloseButton={false}
          className={classes.banner}
        >
          {banner.text}
        </Alert>
      )}

      <Paper withBorder p="lg" radius="lg" mb="md" className={classes.identityCard}>
        <Group gap={8} mb="md" wrap="nowrap">
          <Photo size={15} className={classes.headIcon} />
          <Text className={classes.sectionTitle}>School identity</Text>
        </Group>
        <div className={classes.identityRow}>
          <div className={classes.logoBox}>
            {logoUrl ? (
              <img src={logoUrl} alt="School logo" className={classes.logoPreview} />
            ) : (
              <div className={classes.logoEmpty}>
                <Photo size={26} />
                <span>No logo</span>
              </div>
            )}
            <Group gap={6} mt={8}>
              <label className={`${classes.uploadLabel} ${(!isAdmin || logoBusy) ? classes.disabled : ''}`}>
                <Upload size={14} /> {logoUrl ? 'Replace' : 'Upload'}
                <input
                  type="file" accept="image/png,image/jpeg" hidden
                  disabled={!isAdmin || logoBusy} onChange={uploadLogo}
                />
              </label>
              {logoUrl && (
                <button type="button" className={classes.removeLogo}
                  onClick={removeLogo} disabled={!isAdmin || logoBusy}>
                  <Trash size={14} /> Remove
                </button>
              )}
            </Group>
            <Text size="xs" c="dimmed" mt={4}>PNG or JPEG · 2 MB max</Text>
          </div>

          <div className={classes.identityFields}>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
              <div>
                <Label>School name</Label>
                <TextInput
                  value={brandForm.display_name}
                  disabled={!isAdmin}
                  maxLength={80}
                  onChange={(e) => setBrandForm({ ...brandForm, display_name: e.currentTarget.value })}
                  aria-label="School name"
                />
              </div>
              <div>
                <Label>Short name (report header)</Label>
                <TextInput
                  value={brandForm.caps_name}
                  disabled={!isAdmin}
                  maxLength={80}
                  placeholder="Defaults to the school name"
                  onChange={(e) => setBrandForm({ ...brandForm, caps_name: e.currentTarget.value })}
                  aria-label="School short name"
                />
              </div>
              <div className={classes.span2}>
                <Label>Motto</Label>
                <TextInput
                  value={brandForm.motto}
                  disabled={!isAdmin}
                  maxLength={120}
                  onChange={(e) => setBrandForm({ ...brandForm, motto: e.currentTarget.value })}
                  aria-label="School motto"
                />
              </div>
            </SimpleGrid>
            <Group justify="flex-end" mt="sm">
              <Button type="button" onClick={saveBranding} loading={brandBusy} disabled={!isAdmin}>
                Save school identity
              </Button>
            </Group>
          </div>
        </div>
      </Paper>

      <form onSubmit={save} className={classes.form}>
        {/* ranking */}
        <Paper withBorder p="lg" radius="lg">
          <Group gap={8} mb="md" wrap="nowrap">
            <Settings2 size={15} className={classes.headIcon} />
            <Text className={classes.sectionTitle}>Ranking &amp; positions</Text>
          </Group>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <div>
              <Label>Position scope</Label>
              <Select
                value={form.position_scope}
                disabled={!isAdmin}
                onChange={(value) => setForm({ ...form, position_scope: value })}
                data={[
                  { value: 'arm', label: 'Per class arm (JSS1 A)' },
                  { value: 'cohort', label: 'Level cohort (all arms combined)' },
                ]}
                allowDeselect={false}
                aria-label="Position scope"
              />
            </div>
            <div>
              <Label>Rank method for ties</Label>
              <Select
                value={form.rank_method}
                disabled={!isAdmin}
                onChange={(value) => setForm({ ...form, rank_method: value })}
                data={[
                  { value: 'competition', label: 'Competition (1, 2, 2, 4)' },
                  { value: 'dense', label: 'Dense (1, 2, 2, 3)' },
                ]}
                allowDeselect={false}
                aria-label="Rank method for ties"
              />
            </div>
          </SimpleGrid>
        </Paper>

        {/* cumulative */}
        <Paper withBorder p="lg" radius="lg">
          <Text className={classes.sectionTitle} mb={4}>Cumulative averages</Text>
          <Text className={classes.sectionHint}>How the third-term annual score is built from the three terms.</Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <div>
              <Label>Method</Label>
              <Select
                value={form.cumulative_method}
                disabled={!isAdmin}
                onChange={(value) => setForm({ ...form, cumulative_method: value })}
                data={[
                  { value: 'equal_mean', label: 'Equal mean of the three terms' },
                  { value: 'weighted', label: 'Weighted (term weights below)' },
                ]}
                allowDeselect={false}
                aria-label="Cumulative method"
              />
            </div>
            <div>
              <Label>Term weights (%)</Label>
              {form.cumulative_method === 'weighted' ? (
                <>
                  <Group gap={8} wrap="nowrap">
                    {[1, 2, 3].map((k) => (
                      <TextInput
                        key={k}
                        inputMode="numeric"
                        value={form[`w${k}`]}
                        disabled={!isAdmin}
                        onChange={(e) => setForm({ ...form, [`w${k}`]: e.target.value.replace(/[^\d]/g, '') })}
                        aria-label={`Term ${k} weight`}
                        className={classes.weightInput}
                        styles={{ input: { textAlign: 'center' } }}
                      />
                    ))}
                  </Group>
                  <Text size="xs" c={weightTotal === 100 ? 'dimmed' : 'red'} mt={4}>
                    Total: {weightTotal}% {weightTotal === 100 ? '— ready to save.' : '— must total exactly 100%.'}
                  </Text>
                </>
              ) : (
                <Text size="xs" c="dimmed">
                  Equal mean: each of the three terms counts once. Weights are not used.
                </Text>
              )}
            </div>
          </SimpleGrid>
        </Paper>

        {/* promotion */}
        <Paper withBorder p="lg" radius="lg">
          <Text className={classes.sectionTitle} mb={4}>Promotion verdicts</Text>
          <Text className={classes.sectionHint}>Thresholds the engine applies on the third-term annual average.</Text>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="sm">
            {[['Promotion average', 'promoted_at'], ['Trial band from', 'trial_min'],
              ['Repeat below', 'repeat_below'], ['Core pass mark', 'core_pass_at']].map(([l, k]) => (
              <div key={k}>
                <Label>{l}</Label>
                <TextInput
                  inputMode="decimal"
                  value={form[k]}
                  disabled={!isAdmin}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  aria-label={l}
                  styles={{ input: { textAlign: 'center' } }}
                />
              </div>
            ))}
          </SimpleGrid>
          <div className={classes.mt3}>
            <Label>Core subjects (comma-separated)</Label>
            <TextInput
              value={form.core_subjects}
              disabled={!isAdmin}
              onChange={(e) => setForm({ ...form, core_subjects: e.target.value })}
              aria-label="Core subjects (comma-separated)"
            />
            <Text size="xs" c="dimmed" mt={6}>
              Bands must be continuous: repeat below {form.repeat_below || '—'}, trial from{' '}
              {form.trial_min || '—'} to {form.promoted_at || '—'}, promoted at {form.promoted_at || '—'}.
            </Text>
          </div>
        </Paper>

        {/* discount approvals */}
        <Paper withBorder p="lg" radius="lg">
          <Text className={classes.sectionTitle} mb={4}>Discount approvals</Text>
          <Text className={classes.sectionHint} mb="md">
            A discount above these thresholds stays pending until a different administrator approves
            it. Pending discounts do not affect balances.
          </Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <div>
              <Label>Fixed discount approval at (₦)</Label>
              <NumberInput
                value={form.discount_approval_amount}
                disabled={!isAdmin}
                min={0}
                decimalScale={2}
                thousandSeparator=","
                prefix="₦"
                onChange={(value) => setForm({ ...form, discount_approval_amount: value })}
                aria-label="Fixed discount approval threshold"
              />
            </div>
            <div>
              <Label>Percentage approval above (%)</Label>
              <NumberInput
                value={form.discount_approval_percent}
                disabled={!isAdmin}
                min={0}
                max={100}
                suffix="%"
                onChange={(value) => setForm({ ...form, discount_approval_percent: value })}
                aria-label="Percentage discount approval threshold"
              />
            </div>
          </SimpleGrid>
          <Text size="xs" c="dimmed" mt={6}>
            Set a threshold to 0 to require approval for every discount of that type.
          </Text>
        </Paper>

        {/* school contact - prints on the report card header */}
        <Paper withBorder p="lg" radius="lg">
          <Text className={classes.sectionTitle} mb={4}>School contact details</Text>
          <Text className={classes.sectionHint} mb="md">Shown on every report card so parents can reach the school office.</Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <div>
              <Label>School phone</Label>
              <TextInput
                value={form.school_phone}
                disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, school_phone: e.target.value })}
                aria-label="School phone"
              />
            </div>
            <div>
              <Label>School email</Label>
              <TextInput
                value={form.school_email}
                disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, school_email: e.target.value })}
                aria-label="School email"
              />
            </div>
            <div className={classes.span2}>
              <Label>School address</Label>
              <TextInput
                value={form.school_address}
                disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, school_address: e.target.value })}
                aria-label="School address"
              />
            </div>
          </SimpleGrid>
        </Paper>

        {/* absence / exemption policy */}
        <Paper withBorder p="lg" radius="lg">
          <Text className={classes.sectionTitle} mb={4}>Absence &amp; exemption rules</Text>
          <Text className={classes.sectionHint} mb="md">
            Score Entry cannot record an Absent or Exempt decision until the school approves these
            rules. Only a School Administrator can set the decisions; every change is audited with
            who, when and why.
          </Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <div>
              <Label>Absent rule</Label>
              <Textarea
                value={form.absence_policy}
                disabled={!isAdmin}
                autosize
                minRows={2}
                maxLength={240}
                onChange={(e) => setForm({ ...form, absence_policy: e.currentTarget.value })}
                aria-label="Absent rule"
              />
            </div>
            <div>
              <Label>Exempt rule</Label>
              <Textarea
                value={form.exemption_policy}
                disabled={!isAdmin}
                autosize
                minRows={2}
                maxLength={240}
                onChange={(e) => setForm({ ...form, exemption_policy: e.currentTarget.value })}
                aria-label="Exempt rule"
              />
            </div>
          </SimpleGrid>
          <Checkbox
            mt="md"
            checked={!!form.status_policy_approved}
            disabled={!isAdmin}
            onChange={(e) => setForm({ ...form, status_policy_approved: e.currentTarget.checked })}
            label="The school has approved these Absent and Exempt rules"
          />
        </Paper>

        {/* records */}
        <Paper withBorder p="lg" radius="lg">
          <Text className={classes.sectionTitle} mb="md">Records</Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <div>
              <Label>Admission number prefix</Label>
              <TextInput
                value={form.admission_prefix}
                disabled={!isAdmin}
                maxLength={8}
                onChange={(e) => setForm({ ...form, admission_prefix: e.target.value.toUpperCase() })}
                aria-label="Admission number prefix"
              />
            </div>
            <div>
              <Label>Attendance required to sit exams (%)</Label>
              <TextInput
                inputMode="numeric"
                value={form.attendance_required_pct}
                disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, attendance_required_pct: e.target.value.replace(/[^\d]/g, '') })}
                aria-label="Attendance required to sit exams (%)"
              />
            </div>
          </SimpleGrid>
        </Paper>

        {isAdmin && (
          <Button type="submit" disabled={busy} loading={busy}>Save settings</Button>
        )}
      </form>
    </div>
  );
}
