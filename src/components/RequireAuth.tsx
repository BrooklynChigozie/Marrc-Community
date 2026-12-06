import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';

type AuthState = 'checking' | 'in' | 'out';

// I got the code structure from Supabase Docs - JavaScript: Retrieve a session (getSession)
// Link to website: https://supabase.com/docs/reference/javascript/auth-getsession
// Author name: N/A
// Link to author profile: N/A
// I got the code structure from Supabase Docs - JavaScript: Listen to auth events (onAuthStateChange)
// Link to website: https://supabase.com/docs/reference/javascript/auth-onauthstatechange
// Author name: N/A
// Link to author profile: N/A
// I got the code structure from React Router Docs - Navigate component
// Link to website: https://reactrouter.com/en/main/components/navigate
// Author name: N/A
// Link to author profile: N/A
export default function RequireAuth() {
    const [status, setStatus] = useState<AuthState>('checking');

    useEffect(() => {
        let active = true;

        async function check(): Promise<void> {
            const { data } = await supabase.auth.getSession();
            if (active) setStatus(data.session ? 'in' : 'out');
        }

        check();

        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
            setStatus(session ? 'in' : 'out');
        });

        return () => {
            active = false;
            listener.subscription.unsubscribe();
        };
    }, []);

    if (status === 'checking') {
        return <p style={{ padding: 24, color: 'var(--ink-400)' }}>Loading...</p>;
    }
    if (status === 'out') {
        return <Navigate to="/" replace />;
    }
    return <Outlet />;
}