import { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useRole } from '../lib/useRole';

const ICONS = {
    dashboard: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="7" height="9" rx="1.5" />
            <rect x="14" y="3" width="7" height="5" rx="1.5" />
            <rect x="14" y="12" width="7" height="9" rx="1.5" />
            <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
    ),
    evidence: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M9 13h6M9 17h6" />
        </svg>
    ),
    donations: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.5 12 21 12 21z" />
        </svg>
    ),
    contacts: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="8" r="3.5" />
            <path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5" />
            <path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .7 3.2 2.3 3.5 5.2" />
        </svg>
    ),
};

function initialsOf(email: string | null): string {
    if (!email) return '?';
    return email.slice(0, 2).toUpperCase();
}

export default function Layout() {
    const navigate = useNavigate();
    const { role } = useRole();
    const [email, setEmail] = useState<string | null>(null);

    // I got the code structure from Supabase Docs - JavaScript: Retrieve a user (auth.getUser)
    // Link to website: https://supabase.com/docs/reference/javascript/auth-getuser
    // Author name: N/A
    // Link to author profile: N/A
    useEffect(() => {
        let active = true;
        supabase.auth.getUser().then(({ data }) => {
            if (active) setEmail(data.user?.email ?? null);
        });
        return () => {
            active = false;
        };
    }, []);

    // I got the code structure from Supabase Docs - JavaScript: Sign out (auth.signOut)
    // Link to website: https://supabase.com/docs/reference/javascript/auth-signout
    // Author name: N/A
    // Link to author profile: N/A
    async function handleLogout(): Promise<void> {
        await supabase.auth.signOut();
        navigate('/', { replace: true });
    }

    const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '');

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <div className="sidebar-brand-mark">M</div>
                    <div className="sidebar-brand-text">
                        <strong>MARRC</strong>
                        <span>Community Platform</span>
                    </div>
                </div>

                <div className="sidebar-section">Workspace</div>
                <nav className="sidebar-nav" aria-label="Main">
                    <NavLink to="/dashboard" className={linkClass}>
                        {ICONS.dashboard}
                        Dashboard
                    </NavLink>
                    <NavLink to="/evidence" className={linkClass}>
                        {ICONS.evidence}
                        Evidence
                    </NavLink>
                    <NavLink to="/donations" className={linkClass}>
                        {ICONS.donations}
                        Donations
                    </NavLink>
                    <NavLink to="/contacts" className={linkClass}>
                        {ICONS.contacts}
                        Contacts
                    </NavLink>
                    {/* Basic links for the 0016/0017 test pages; frontend team to add icons. */}
                    <NavLink to="/campaigns" className={linkClass}>
                        {ICONS.donations}
                        Campaigns
                    </NavLink>
                    <NavLink to="/billing" className={linkClass}>
                        {ICONS.evidence}
                        Billing complaints
                    </NavLink>
                </nav>

                <div className="sidebar-footer">
                    <div className="user-card">
                        <div className="avatar">{initialsOf(email)}</div>
                        <div className="user-meta">
                            <strong title={email ?? ''}>{email ?? 'Signed in'}</strong>
                            <span>{role ?? 'member'}</span>
                        </div>
                    </div>
                    <button type="button" onClick={handleLogout}>
                        Log out
                    </button>
                </div>
            </aside>

            <main className="main-content">
                <Outlet />
            </main>
        </div>
    );
}
