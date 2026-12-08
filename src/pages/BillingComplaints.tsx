// BASIC TEST UI (backend: supabase/migrations/0017_billing_complaints.sql).
// Functional only, so the backend can be exercised. Frontend team: restyle freely.
// Data contract:
//   from('billing_complaints').insert  -> any signed-in user (resident logs own complaint).
//       Server sets reference (BILL-YYYY-#####), status='new', consent_at, submitted_by.
//   from('billing_complaints').select  -> residents get their own rows; admin/coordinator get all.
//   from('billing_complaints').update  -> admin/coordinator only (status, staff_notes).
//       Server stamps reviewed_by/reviewed_at on status change. Staff cannot turn consent ON.
//   rpc('billing_complaint_stats')     -> counts only (total, consented_for_action,
//       total_disputed, by_status, by_issue, by_ward). Safe for any signed-in user.
//   documents.billing_complaint_id     -> link uploaded bills/statements to a complaint.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useRole, canWrite } from '../lib/useRole';
import { formatDate, formatRand } from '../lib/format';

// Keys must match the check constraint in 0017.
const ISSUES: Record<string, string> = {
    estimated_readings: 'Estimated readings for more than 3 months',
    incorrect_reading: 'Incorrect billing / meter reading',
    disconnected_while_paid: 'Disconnected despite paying on time',
    reconnection_fees: 'Charged reconnection fees',
    disconnected_during_dispute: 'Disconnected while a dispute was open',
    disconnected_without_notice: 'Disconnected without notice',
    interest_on_disputed_amount: 'Interest charged on a disputed amount',
    multiple_billing_cycle: 'Forced into arrears by the multiple billing cycle',
    no_statement_received: 'Not receiving statements',
    query_unresolved: 'Query or dispute never resolved',
    other: 'Other',
};
const STATUSES = ['new', 'verified', 'escalated', 'resolved', 'withdrawn'];

interface Complaint {
    id: string;
    reference: string;
    resident_name: string;
    suburb: string;
    ward: number | null;
    issues: string[];
    amount_disputed: number | null;
    consent_legal_action: boolean;
    status: string;
    staff_notes: string | null;
    created_at: string;
}

interface Stats {
    total: number;
    consented_for_action: number;
    total_disputed: number;
    by_issue: Record<string, number>;
    by_ward: Record<string, number>;
}

const empty = {
    resident_name: '', contact_phone: '', contact_email: '', suburb: '', ward: '', rra_name: '',
    municipal_account_no: '', description: '', amount_disputed: '', problem_since: '',
    dispute_lodged_on: '', municipal_reference: '',
};

export default function BillingComplaints() {
    const { role } = useRole();
    const staff = canWrite(role);
    const [rows, setRows] = useState<Complaint[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const [form, setForm] = useState({ ...empty });
    const [issues, setIssues] = useState<string[]>([]);
    const [consentAction, setConsentAction] = useState(false);
    const [consentContact, setConsentContact] = useState(false);

    const load = async () => {
        const [list, s] = await Promise.all([
            supabase
                .from('billing_complaints')
                .select('id, reference, resident_name, suburb, ward, issues, amount_disputed, consent_legal_action, status, staff_notes, created_at')
                .order('created_at', { ascending: false }),
            supabase.rpc('billing_complaint_stats'),
        ]);
        if (list.error) setError(list.error.message);
        else setRows(list.data ?? []);
        if (!s.error) setStats(s.data as Stats);
    };

    useEffect(() => {
        load();
    }, []);

    const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm({ ...form, [key]: e.target.value });

    const toggleIssue = (key: string) =>
        setIssues(issues.includes(key) ? issues.filter((i) => i !== key) : [...issues, key]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);
        if (issues.length === 0) return setError('Tick at least one problem.');
        if (!form.contact_phone && !form.contact_email) return setError('Give a phone number or an email address.');

        const orNull = (v: string) => (v.trim() === '' ? null : v.trim());
        const { data, error } = await supabase
            .from('billing_complaints')
            .insert({
                resident_name: form.resident_name.trim(),
                contact_phone: orNull(form.contact_phone),
                contact_email: orNull(form.contact_email),
                suburb: form.suburb.trim(),
                ward: form.ward ? Number(form.ward) : null,
                rra_name: orNull(form.rra_name),
                municipal_account_no: orNull(form.municipal_account_no),
                description: orNull(form.description),
                amount_disputed: form.amount_disputed ? Number(form.amount_disputed) : null,
                problem_since: orNull(form.problem_since),
                dispute_lodged_on: orNull(form.dispute_lodged_on),
                municipal_reference: orNull(form.municipal_reference),
                issues,
                consent_legal_action: consentAction,
                consent_contact: consentContact,
            })
            .select('reference')
            .single();
        if (error) return setError(error.message);

        setNotice(`Complaint logged. Reference: ${data.reference}`);
        setForm({ ...empty });
        setIssues([]);
        setConsentAction(false);
        setConsentContact(false);
        load();
    };

    const updateStatus = async (c: Complaint, status: string) => {
        setError(null);
        const { data, error } = await supabase.from('billing_complaints').update({ status }).eq('id', c.id).select('id');
        if (error) return setError(error.message);
        if (!data?.length) return setError('You do not have permission to update complaints.');
        load();
    };

    const editNotes = async (c: Complaint) => {
        const notes = window.prompt(`Staff notes for ${c.reference}:`, c.staff_notes ?? '');
        if (notes === null) return;
        const { error } = await supabase.from('billing_complaints').update({ staff_notes: notes }).eq('id', c.id);
        if (error) return setError(error.message);
        load();
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Billing complaints</h1>
                    <p>Msunduzi billing problems, logged as evidence for MARRC's class action.</p>
                </div>
            </div>

            {error && <div className="alert alert-error" role="alert">{error}</div>}
            {notice && <div className="alert alert-info">{notice}</div>}

            {stats && (
                <div className="stat-grid">
                    <div className="stat-card"><div className="stat-label">Complaints</div><div className="stat-value">{stats.total}</div></div>
                    <div className="stat-card"><div className="stat-label">Consented to legal action</div><div className="stat-value">{stats.consented_for_action}</div></div>
                    <div className="stat-card"><div className="stat-label">Amount in dispute</div><div className="stat-value">{formatRand(stats.total_disputed)}</div></div>
                    <div className="stat-card">
                        <div className="stat-label">Top problems</div>
                        {Object.entries(stats.by_issue).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => (
                            <div key={k}>{n} × {ISSUES[k] ?? k}</div>
                        ))}
                    </div>
                </div>
            )}

            <section className="card">
                <div className="card-header"><h2>Log a billing problem</h2></div>
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="field"><label htmlFor="b-name">Resident name</label><input id="b-name" value={form.resident_name} onChange={set('resident_name')} required /></div>
                        <div className="field"><label htmlFor="b-phone">Phone</label><input id="b-phone" type="tel" value={form.contact_phone} onChange={set('contact_phone')} /></div>
                        <div className="field"><label htmlFor="b-email">Email</label><input id="b-email" type="email" value={form.contact_email} onChange={set('contact_email')} /></div>
                        <div className="field"><label htmlFor="b-suburb">Suburb</label><input id="b-suburb" value={form.suburb} onChange={set('suburb')} required /></div>
                        <div className="field"><label htmlFor="b-ward">Ward</label><input id="b-ward" type="number" min="1" max="50" value={form.ward} onChange={set('ward')} /></div>
                        <div className="field"><label htmlFor="b-rra">Ratepayers association</label><input id="b-rra" value={form.rra_name} onChange={set('rra_name')} /></div>
                        <div className="field"><label htmlFor="b-acc">Municipal account no.</label><input id="b-acc" value={form.municipal_account_no} onChange={set('municipal_account_no')} /></div>
                        <div className="field"><label htmlFor="b-amt">Amount disputed (R)</label><input id="b-amt" type="number" min="0" step="0.01" value={form.amount_disputed} onChange={set('amount_disputed')} /></div>
                        <div className="field"><label htmlFor="b-since">Problem since</label><input id="b-since" type="date" value={form.problem_since} onChange={set('problem_since')} /></div>
                        <div className="field"><label htmlFor="b-disp">Disputed with municipality on</label><input id="b-disp" type="date" value={form.dispute_lodged_on} onChange={set('dispute_lodged_on')} /></div>
                        <div className="field"><label htmlFor="b-mref">Municipal query reference</label><input id="b-mref" value={form.municipal_reference} onChange={set('municipal_reference')} /></div>
                    </div>

                    <fieldset>
                        <legend>What went wrong? (tick all that apply)</legend>
                        {Object.entries(ISSUES).map(([key, label]) => (
                            <label key={key} style={{ display: 'block' }}>
                                <input type="checkbox" checked={issues.includes(key)} onChange={() => toggleIssue(key)} /> {label}
                            </label>
                        ))}
                    </fieldset>

                    <div className="field">
                        <label htmlFor="b-desc">Details</label>
                        <textarea id="b-desc" rows={3} value={form.description} onChange={set('description')} />
                    </div>

                    <fieldset>
                        <legend>Consent (POPIA)</legend>
                        <label style={{ display: 'block' }}>
                            <input type="checkbox" checked={consentAction} onChange={(e) => setConsentAction(e.target.checked)} /> I agree that MARRC may use this complaint in legal action against Msunduzi Municipality.
                        </label>
                        <label style={{ display: 'block' }}>
                            <input type="checkbox" checked={consentContact} onChange={(e) => setConsentContact(e.target.checked)} /> MARRC may contact me about this complaint.
                        </label>
                    </fieldset>

                    <div className="form-actions"><button type="submit" className="btn-primary">Submit complaint</button></div>
                </form>
            </section>

            <section className="card card-flush">
                <div className="card-header"><h2>{staff ? 'All complaints' : 'My complaints'}</h2></div>
                {rows.length === 0 ? (
                    <div className="empty">No complaints yet.</div>
                ) : (
                    <div className="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Reference</th><th>Resident</th><th>Area</th><th>Problems</th><th>Disputed</th><th>Consent</th><th>Logged</th><th>Status</th>
                                    {staff && <th>Notes</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((c) => (
                                    <tr key={c.id}>
                                        <td data-label="Reference">{c.reference}</td>
                                        <td data-label="Resident">{c.resident_name}</td>
                                        <td data-label="Area">{c.suburb}{c.ward ? ` (ward ${c.ward})` : ''}</td>
                                        <td data-label="Problems">{c.issues.map((i) => ISSUES[i] ?? i).join('; ')}</td>
                                        <td data-label="Disputed">{c.amount_disputed !== null ? formatRand(c.amount_disputed) : '—'}</td>
                                        <td data-label="Consent">{c.consent_legal_action ? 'Yes' : 'No'}</td>
                                        <td data-label="Logged">{formatDate(c.created_at)}</td>
                                        <td data-label="Status">
                                            {staff ? (
                                                <select aria-label="Status" value={c.status} onChange={(e) => updateStatus(c, e.target.value)}>
                                                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                                                </select>
                                            ) : c.status}
                                        </td>
                                        {staff && (
                                            <td data-label="Notes">
                                                {c.staff_notes ?? ''} <button type="button" className="btn-sm" onClick={() => editNotes(c)}>Edit</button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
