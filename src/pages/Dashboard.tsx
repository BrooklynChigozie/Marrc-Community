import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useRole, canWrite } from '../lib/useRole';
import { formatDate, formatRand } from '../lib/format';

interface RecentDocument {
    id: string;
    title: string;
    matter_reference: string | null;
    integrity_status: 'pending' | 'verified' | 'rejected';
    legal_hold: boolean;
    created_at: string;
}

interface RecentDonation {
    id: string;
    donor_name: string;
    amount: number;
    method: string | null;
    campaign: string | null;
}

const STATUS_BADGE: Record<RecentDocument['integrity_status'], { label: string; tone: string }> = {
    verified: { label: 'Verified', tone: 'badge-green' },
    pending: { label: 'Pending', tone: 'badge-amber' },
    rejected: { label: 'Rejected', tone: 'badge-red' },
};

export default function Dashboard() {
    const { role } = useRole();
    const staff = canWrite(role);

    const [documents, setDocuments] = useState<RecentDocument[] | null>(null);
    const [donations, setDonations] = useState<RecentDonation[] | null>(null);
    const [contactCount, setContactCount] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    // I got the code structure from Supabase Docs - JavaScript: Fetch data (select) and count
    // Link to website: https://supabase.com/docs/reference/javascript/select
    // Author name: N/A
    // Link to author profile: N/A
    useEffect(() => {
        let active = true;

        async function loadStats(): Promise<void> {
            // RLS decides what each role sees: staff see everything, members only their own rows.
            const [docs, dons, contacts] = await Promise.all([
                supabase
                    .from('documents')
                    .select('id, title, matter_reference, integrity_status, legal_hold, created_at')
                    .order('created_at', { ascending: false }),
                supabase
                    .from('donations')
                    .select('id, donor_name, amount, method, campaign')
                    .order('created_at', { ascending: false }),
                supabase.from('contacts').select('id', { count: 'exact', head: true }),
            ]);

            if (!active) return;

            const firstError = docs.error ?? dons.error ?? contacts.error;
            if (firstError) setError(firstError.message);

            setDocuments((docs.data ?? []) as RecentDocument[]);
            setDonations((dons.data ?? []) as RecentDonation[]);
            setContactCount(contacts.count ?? 0);
        }

        loadStats();
        return () => {
            active = false;
        };
    }, []);

    const verified = documents?.filter((d) => d.integrity_status === 'verified').length ?? 0;
    const pending = documents?.filter((d) => d.integrity_status === 'pending').length ?? 0;
    const holds = documents?.filter((d) => d.legal_hold).length ?? 0;
    const donationTotal = (donations ?? []).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    const donationLabel = staff ? 'Donations received' : 'Your donations';

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Dashboard</h1>
                    <p>
                        {staff
                            ? 'An overview of evidence, donations and contacts across MARRC.'
                            : 'An overview of your submissions and the MARRC contact directory.'}
                    </p>
                </div>
                <Link to="/evidence" className="btn btn-primary">Submit evidence</Link>
            </div>

            {error && <div className="alert alert-error" role="alert">{error}</div>}

            <div className="stat-grid">
                <div className="stat-card">
                    <div className="stat-label"><i />{staff ? 'Documents' : 'Your documents'}</div>
                    <div className="stat-value">{documents ? documents.length : '—'}</div>
                    <div className="stat-hint">{documents ? `${verified} verified · ${pending} pending` : ' '}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label"><i className="red" />Legal holds</div>
                    <div className="stat-value">{documents ? holds : '—'}</div>
                    <div className="stat-hint">Protected from deletion</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label"><i className="green" />{donationLabel}</div>
                    <div className="stat-value">{donations ? formatRand(donationTotal) : '—'}</div>
                    <div className="stat-hint">{donations ? `${donations.length} donation${donations.length === 1 ? '' : 's'}` : ' '}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label"><i className="amber" />Contacts</div>
                    <div className="stat-value">{contactCount ?? '—'}</div>
                    <div className="stat-hint">In the shared directory</div>
                </div>
            </div>

            <div className="dash-grid">
                <section className="card card-flush">
                    <div className="card-header">
                        <h2>Recent evidence</h2>
                        <Link to="/evidence" className="btn-link">View all</Link>
                    </div>
                    {documents === null ? (
                        <div className="empty">Loading…</div>
                    ) : documents.length === 0 ? (
                        <div className="empty">
                            <strong>No evidence yet</strong>
                            Submit a document to start the repository.
                        </div>
                    ) : (
                        <div className="table-wrap" style={{ marginTop: 12 }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Document</th>
                                        <th>Added</th>
                                        <th>Integrity</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {documents.slice(0, 6).map((doc) => (
                                        <tr key={doc.id}>
                                            <td className="cell-primary" data-label="Document">
                                                <span className="cell-title">{doc.title}</span>
                                                <span className="cell-sub">{doc.matter_reference ?? 'No matter reference'}</span>
                                            </td>
                                            <td data-label="Added">{formatDate(doc.created_at)}</td>
                                            <td data-label="Integrity">
                                                <span className="badge-group">
                                                    <span className={`badge ${STATUS_BADGE[doc.integrity_status].tone}`}>
                                                    {STATUS_BADGE[doc.integrity_status].label}
                                                </span>
                                                {doc.legal_hold && <span className="badge badge-red">Legal hold</span>}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className="card card-flush">
                    <div className="card-header">
                        <h2>Recent donations</h2>
                        <Link to="/donations" className="btn-link">View all</Link>
                    </div>
                    {donations === null ? (
                        <div className="empty">Loading…</div>
                    ) : donations.length === 0 ? (
                        <div className="empty" style={{ paddingBottom: 32 }}>
                            <strong>No donations yet</strong>
                            Logged donations will show up here.
                        </div>
                    ) : (
                        <div style={{ marginTop: 12 }}>
                            {donations.slice(0, 5).map((donation) => (
                                <div className="list-row" key={donation.id}>
                                    <div>
                                        <strong>{donation.donor_name}</strong>
                                        <small>{[donation.campaign, donation.method].filter(Boolean).join(' · ') || '—'}</small>
                                    </div>
                                    <span className="amount">{formatRand(donation.amount)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
