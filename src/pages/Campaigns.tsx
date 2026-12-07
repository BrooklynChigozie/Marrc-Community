// BASIC TEST UI (backend: supabase/migrations/0016_campaigns.sql).
// Functional only, so the backend can be exercised. Frontend team: restyle freely.
// Data contract:
//   rpc('campaign_progress')  -> CampaignProgress[]  (any signed-in user; totals only)
//   from('campaigns').insert / update                 (admin, coordinator)
//   from('campaigns').delete                          (admin)
// Donations link automatically: typing a campaign's name on the Donations page
// (any case) links the donation; no frontend change needed there.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useRole, canWrite } from '../lib/useRole';
import { formatRand } from '../lib/format';

interface CampaignProgress {
    id: string;
    name: string;
    description: string | null;
    target_amount: number | null;
    opening_balance: number;
    captured_amount: number;
    raised_amount: number;
    donation_count: number;
    percent: number | null;
    is_active: boolean;
}

export default function Campaigns() {
    const { role } = useRole();
    const staff = canWrite(role);
    const [rows, setRows] = useState<CampaignProgress[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [target, setTarget] = useState('');
    const [opening, setOpening] = useState('');

    const load = async () => {
        setLoading(true);
        const { data, error } = await supabase.rpc('campaign_progress');
        if (error) setError(error.message);
        else setRows((data ?? []) as CampaignProgress[]);
        setLoading(false);
    };

    useEffect(() => {
        load();
    }, []);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        const { error } = await supabase.from('campaigns').insert({
            name: name.trim(),
            description: description.trim() || null,
            target_amount: target ? Number(target) : null,
            opening_balance: opening ? Number(opening) : 0,
        });
        if (error) return setError(error.message);
        setName('');
        setDescription('');
        setTarget('');
        setOpening('');
        load();
    };

    const setOpeningBalance = async (c: CampaignProgress) => {
        const value = window.prompt(`Money raised for "${c.name}" outside the platform (EFT/SnapScan history):`, String(c.opening_balance));
        if (value === null) return;
        const { data, error } = await supabase.from('campaigns').update({ opening_balance: Number(value) }).eq('id', c.id).select('id');
        if (error) return setError(error.message);
        if (!data?.length) return setError('You do not have permission to edit campaigns.');
        load();
    };

    const toggleActive = async (c: CampaignProgress) => {
        const { error } = await supabase.from('campaigns').update({ is_active: !c.is_active }).eq('id', c.id);
        if (error) return setError(error.message);
        load();
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Campaigns</h1>
                    <p>Fundraising targets and live progress. Donations link by campaign name.</p>
                </div>
            </div>

            {error && <div className="alert alert-error" role="alert">{error}</div>}

            {loading ? (
                <div className="empty">Loading campaigns…</div>
            ) : rows.length === 0 ? (
                <div className="empty"><strong>No campaigns yet</strong></div>
            ) : (
                <div className="stat-grid">
                    {rows.map((c) => (
                        <div className="stat-card" key={c.id} style={{ opacity: c.is_active ? 1 : 0.6 }}>
                            <div className="stat-label">{c.name}{c.is_active ? '' : ' (closed)'}</div>
                            <div className="stat-value">{formatRand(c.raised_amount)}</div>
                            {c.target_amount !== null && (
                                <>
                                    <progress max={100} value={Math.min(Number(c.percent ?? 0), 100)} style={{ width: '100%' }} />
                                    <div>{c.percent}% of {formatRand(c.target_amount)}</div>
                                </>
                            )}
                            <small>
                                {c.donation_count} donation(s) captured ({formatRand(c.captured_amount)}) + {formatRand(c.opening_balance)} opening balance
                            </small>
                            {c.description && <p>{c.description}</p>}
                            {staff && (
                                <div className="row-actions">
                                    <button type="button" className="btn-sm" onClick={() => setOpeningBalance(c)}>Opening balance</button>
                                    <button type="button" className="btn-sm" onClick={() => toggleActive(c)}>{c.is_active ? 'Close' : 'Reopen'}</button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {staff && (
                <section className="card">
                    <div className="card-header"><h2>New campaign</h2></div>
                    <form onSubmit={handleAdd}>
                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="cp-name">Name</label>
                                <input id="cp-name" value={name} onChange={(e) => setName(e.target.value)} required />
                            </div>
                            <div className="field">
                                <label htmlFor="cp-target">Target (R)</label>
                                <input id="cp-target" type="number" min="1" step="0.01" value={target} onChange={(e) => setTarget(e.target.value)} />
                            </div>
                            <div className="field">
                                <label htmlFor="cp-open">Already raised (R)</label>
                                <input id="cp-open" type="number" min="0" step="0.01" value={opening} onChange={(e) => setOpening(e.target.value)} />
                            </div>
                            <div className="field">
                                <label htmlFor="cp-desc">Description</label>
                                <input id="cp-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
                            </div>
                        </div>
                        <div className="form-actions">
                            <button type="submit" className="btn-primary">Create campaign</button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}
