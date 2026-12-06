import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useRole, canDelete } from '../lib/useRole';
import { formatRand, triggerDownload } from '../lib/format';

interface Donation {
    id: string;
    donor_name: string;
    amount: number;
    method: string;
    campaign: string;
    donation_receipt_details: { receipt_number: string } | { receipt_number: string }[] | null;
}

function receiptNumberOf(donation: Donation): string | null {
    const details = donation.donation_receipt_details;
    if (!details) return null;
    return Array.isArray(details) ? (details[0]?.receipt_number ?? null) : details.receipt_number;
}

// I got the code structure from Supabase Docs - JavaScript: Invokes a Supabase Edge Function
// Link to website: https://supabase.com/docs/reference/javascript/functions-invoke
// Author name: N/A
// Link to author profile: N/A
// I got the code structure from MDN Web Docs - Window: atob() method (base64 decode)
// Link to website: https://developer.mozilla.org/en-US/docs/Web/API/Window/atob
// Author name: N/A
// Link to author profile: N/A
async function downloadReceipt(donationId: string): Promise<string | null> {
    const { data, error } = await supabase.functions.invoke<{ filename: string; pdf_base64: string }>(
        'generate-receipt',
        { body: { donation_id: donationId } },
    );
    if (error || !data) return 'Could not generate the receipt.';
    const bytes = Uint8Array.from(atob(data.pdf_base64), (char) => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    triggerDownload(url, data.filename || 'receipt.pdf');
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return null;
}

export default function DonationForm() {
    const { role } = useRole();
    const [donations, setDonations] = useState<Donation[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [saving, setSaving] = useState(false);
    const [receiptBusyId, setReceiptBusyId] = useState<string | null>(null);

    // Add form state
    const [donorName, setDonorName] = useState('');
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('');
    const [campaign, setCampaign] = useState('');
    const [wantReceipt, setWantReceipt] = useState(false);
    const [donorType, setDonorType] = useState('natural_person');
    const [donorIdNumber, setDonorIdNumber] = useState('');
    const [donorTaxRef, setDonorTaxRef] = useState('');
    const [donorEmail, setDonorEmail] = useState('');
    const [donorPhone, setDonorPhone] = useState('');
    const [donorAddress, setDonorAddress] = useState('');

    // Edit state
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editDonorName, setEditDonorName] = useState('');
    const [editAmount, setEditAmount] = useState('');
    const [editMethod, setEditMethod] = useState('');
    const [editCampaign, setEditCampaign] = useState('');

    // I got the code structure from Supabase Docs - JavaScript: Fetch data (select), with embedded resource
    // Link to website: https://supabase.com/docs/reference/javascript/select
    // Author name: N/A
    // Link to author profile: N/A
    const fetchDonations = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('donations')
            .select('id, donor_name, amount, method, campaign, donation_receipt_details(receipt_number)')
            .order('donor_name', { ascending: true });

        // RLS returns all rows for admin/coordinator, or only the member's own rows.
        if (error) setError(error.message);
        else setDonations(data ?? []);
        setLoading(false);
    };

    useEffect(() => {
        fetchDonations();
    }, []);

    // I got the code structure from MDN Web Docs - Crypto: randomUUID() method
    // Link to website: https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID
    // Author name: N/A
    // Link to author profile: N/A
    // I got the code structure from Supabase Docs - JavaScript: Insert data
    // Link to website: https://supabase.com/docs/reference/javascript/insert
    // Author name: N/A
    // Link to author profile: N/A
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(false);
        setSaving(true);

        try {
            // Client-generated id so the receipt row can reference the donation without
            // reading it back. logged_by is filled by the DB default (auth.uid()), which
            // also makes this donation (and its receipt) owned by the person logging it.
            const donationId = crypto.randomUUID();

            const { error } = await supabase
                .from('donations')
                .insert({ id: donationId, donor_name: donorName, amount: Number(amount), method, campaign });

            if (error) {
                setError(error.message);
                return;
            }

            if (wantReceipt) {
                const { error: detailsError } = await supabase.from('donation_receipt_details').insert({
                    donation_id: donationId,
                    donor_type: donorType,
                    donor_id_number: donorIdNumber,
                    donor_tax_ref: donorTaxRef || null,
                    donor_email: donorEmail,
                    donor_phone: donorPhone || null,
                    donor_address: donorAddress,
                });

                if (detailsError) {
                    setError(`Donation saved, but the certificate details failed: ${detailsError.message}`);
                    fetchDonations();
                    return;
                }
            }

            setSuccess(true);
            setDonorName('');
            setAmount('');
            setMethod('');
            setCampaign('');
            setWantReceipt(false);
            setDonorType('natural_person');
            setDonorIdNumber('');
            setDonorTaxRef('');
            setDonorEmail('');
            setDonorPhone('');
            setDonorAddress('');
            fetchDonations();
        } finally {
            setSaving(false);
        }
    };

    const startEdit = (donation: Donation) => {
        setEditingId(donation.id);
        setEditDonorName(donation.donor_name);
        setEditAmount(String(donation.amount));
        setEditMethod(donation.method);
        setEditCampaign(donation.campaign);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditDonorName('');
        setEditAmount('');
        setEditMethod('');
        setEditCampaign('');
    };

    // I got the code structure from Supabase Docs - JavaScript: Update data
    // Link to website: https://supabase.com/docs/reference/javascript/update
    // Author name: N/A
    // Link to author profile: N/A
    // .select() returns affected rows; empty = RLS refused (donation edits are admin-only).
    const handleUpdate = async (id: string) => {
        setError(null);
        setSuccess(false);

        const { data, error } = await supabase
            .from('donations')
            .update({
                donor_name: editDonorName,
                amount: Number(editAmount),
                method: editMethod,
                campaign: editCampaign,
            })
            .eq('id', id)
            .select('id');

        if (error) {
            setError(error.message);
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to edit donations.');
            return;
        }

        cancelEdit();
        fetchDonations();
    };

    // I got the code structure from Supabase Docs - JavaScript: Delete data
    // Link to website: https://supabase.com/docs/reference/javascript/delete
    // Author name: N/A
    // Link to author profile: N/A
    const handleDelete = async (donation: Donation) => {
        if (!window.confirm(`Delete the donation from ${donation.donor_name}? This cannot be undone.`)) return;
        setError(null);
        setSuccess(false);

        const { data, error } = await supabase.from('donations').delete().eq('id', donation.id).select('id');

        if (error) {
            setError(error.message);
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to delete donations.');
            return;
        }

        fetchDonations();
    };

    const handleReceipt = async (donation: Donation) => {
        setError(null);
        setSuccess(false);
        setReceiptBusyId(donation.id);
        const message = await downloadReceipt(donation.id);
        setReceiptBusyId(null);
        if (message) setError(message);
    };

    const total = donations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

    // I got the code structure from React Docs - Conditional Rendering
    // Link to website: https://react.dev/learn/conditional-rendering
    // Author name: N/A
    // Link to author profile: N/A
    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Donations</h1>
                    <p>Log donations and issue Section 18A tax certificates when a donor asks for one.</p>
                </div>
            </div>

            {success && <div className="alert alert-success" role="status">Donation recorded.</div>}
            {error && <div className="alert alert-error" role="alert">{error}</div>}

            <section className="card">
                <div className="card-header">
                    <h2>Log a donation</h2>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="d-name">Donor name</label>
                            <input id="d-name" type="text" placeholder="e.g. Anna Botha" value={donorName} onChange={(e) => setDonorName(e.target.value)} required />
                        </div>
                        <div className="field">
                            <label htmlFor="d-amount">Amount (ZAR)</label>
                            <input id="d-amount" type="number" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} min="0" step="0.01" required />
                        </div>
                        <div className="field">
                            <label htmlFor="d-method">Method</label>
                            <input id="d-method" type="text" list="donation-methods" placeholder="EFT, Card, Cash…" value={method} onChange={(e) => setMethod(e.target.value)} required />
                            <datalist id="donation-methods">
                                <option value="EFT" />
                                <option value="Card" />
                                <option value="Cash" />
                                <option value="Cheque" />
                            </datalist>
                        </div>
                        <div className="field">
                            <label htmlFor="d-campaign">Campaign</label>
                            <input id="d-campaign" type="text" placeholder="e.g. Winter relief" value={campaign} onChange={(e) => setCampaign(e.target.value)} required />
                        </div>

                        <label className="check-row field-full">
                            <input type="checkbox" checked={wantReceipt} onChange={(e) => setWantReceipt(e.target.checked)} />
                            Issue a Section 18A tax certificate for this donation
                        </label>

                        {wantReceipt && (
                            <>
                                <p className="alert alert-warn field-full" style={{ margin: 0 }}>
                                    To issue a valid Section 18A certificate, SARS requires these details,
                                    and they must be reported to SARS. They are only stored because you
                                    asked for a certificate.
                                </p>
                                <div className="field">
                                    <label htmlFor="d-type">Donor type</label>
                                    <select id="d-type" value={donorType} onChange={(e) => setDonorType(e.target.value)}>
                                        <option value="natural_person">Natural person</option>
                                        <option value="company">Company</option>
                                        <option value="trust">Trust</option>
                                    </select>
                                </div>
                                <div className="field">
                                    <label htmlFor="d-id">ID / registration number</label>
                                    <input id="d-id" type="text" value={donorIdNumber} onChange={(e) => setDonorIdNumber(e.target.value)} required />
                                </div>
                                <div className="field">
                                    <label htmlFor="d-tax">Income tax reference (if available)</label>
                                    <input id="d-tax" type="text" value={donorTaxRef} onChange={(e) => setDonorTaxRef(e.target.value)} />
                                </div>
                                <div className="field">
                                    <label htmlFor="d-email">Email</label>
                                    <input id="d-email" type="email" value={donorEmail} onChange={(e) => setDonorEmail(e.target.value)} required />
                                </div>
                                <div className="field">
                                    <label htmlFor="d-phone">Contact number (optional)</label>
                                    <input id="d-phone" type="text" value={donorPhone} onChange={(e) => setDonorPhone(e.target.value)} />
                                </div>
                                <div className="field">
                                    <label htmlFor="d-address">Address</label>
                                    <input id="d-address" type="text" value={donorAddress} onChange={(e) => setDonorAddress(e.target.value)} required />
                                </div>
                            </>
                        )}
                    </div>
                    <div className="form-actions">
                        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Add donation'}</button>
                    </div>
                </form>
            </section>

            <section className="card card-flush">
                <div className="card-header">
                    <h2>Donation history</h2>
                    <p>{donations.length} {donations.length === 1 ? 'donation' : 'donations'} · {formatRand(total)} total</p>
                </div>
                {loading ? (
                    <div className="empty">Loading donations…</div>
                ) : donations.length === 0 ? (
                    <div className="empty">
                        <strong>No donations found</strong>
                        Log a donation above and it will appear here.
                    </div>
                ) : (
                    <div className="table-wrap" style={{ marginTop: 12 }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Donor</th>
                                    <th className="num">Amount</th>
                                    <th>Method</th>
                                    <th>Campaign</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {donations.map((donation) => (
                                    <tr key={donation.id}>
                                        {editingId === donation.id ? (
                                            <>
                                                <td className="cell-primary" data-label="Donor"><input type="text" aria-label="Donor name" value={editDonorName} onChange={(e) => setEditDonorName(e.target.value)} /></td>
                                                <td data-label="Amount"><input type="number" aria-label="Amount" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} min="0" step="0.01" /></td>
                                                <td data-label="Method"><input type="text" aria-label="Method" value={editMethod} onChange={(e) => setEditMethod(e.target.value)} /></td>
                                                <td data-label="Campaign"><input type="text" aria-label="Campaign" value={editCampaign} onChange={(e) => setEditCampaign(e.target.value)} /></td>
                                                <td className="cell-actions">
                                                    <div className="row-actions">
                                                        <button type="button" className="btn-sm btn-primary" onClick={() => handleUpdate(donation.id)}>Save</button>
                                                        <button type="button" className="btn-sm" onClick={cancelEdit}>Cancel</button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className="cell-primary" data-label="Donor">
                                                    <span className="cell-title">{donation.donor_name}</span>
                                                    {receiptNumberOf(donation) && <span className="cell-sub">Certificate {receiptNumberOf(donation)}</span>}
                                                </td>
                                                <td className="num" data-label="Amount">{formatRand(donation.amount)}</td>
                                                <td data-label="Method"><span className="badge badge-blue badge-plain">{donation.method}</span></td>
                                                <td data-label="Campaign">{donation.campaign}</td>
                                                <td className="cell-actions">
                                                    <div className="row-actions">
                                                        {receiptNumberOf(donation) && (
                                                            <button type="button" className="btn-sm" onClick={() => handleReceipt(donation)} disabled={receiptBusyId === donation.id}>
                                                                {receiptBusyId === donation.id ? 'Preparing…' : 'Receipt'}
                                                            </button>
                                                        )}
                                                        {canDelete(role) && (
                                                            <>
                                                                <button type="button" className="btn-sm" onClick={() => startEdit(donation)}>Edit</button>
                                                                <button type="button" className="btn-sm btn-danger" onClick={() => handleDelete(donation)}>Delete</button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </>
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
