import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function Login() {
    const [mode, setMode] = useState<'login' | 'signup'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    // I got the code structure from Supabase Docs - JavaScript: Sign in a user (signInWithPassword)
    // Link to website: https://supabase.com/docs/reference/javascript/auth-signinwithpassword
    // Author name: N/A
    // Link to author profile: N/A
    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setMessage(null);
        setSubmitting(true);
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        setSubmitting(false);
        if (error) setError(error.message);
        else navigate('/dashboard');
    };

    // I got the code structure from Supabase Docs - JavaScript: Create a new user (signUp)
    // Link to website: https://supabase.com/docs/reference/javascript/auth-signup
    // Author name: N/A
    // Link to author profile: N/A
    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setMessage(null);
        setSubmitting(true);
        const { data, error } = await supabase.auth.signUp({ email, password });
        setSubmitting(false);
        if (error) {
            setError(error.message);
            return;
        }
        // If email confirmation is off in Supabase, signUp returns a session immediately.
        if (data.session) navigate('/dashboard');
        else setMessage('Account created. Check your email to confirm it, then log in.');
    };

    const toggleMode = () => {
        setMode(mode === 'login' ? 'signup' : 'login');
        setError(null);
        setMessage(null);
    };

    const isLogin = mode === 'login';

    return (
        <div className="auth-shell">
            <aside className="auth-aside">
                <div className="sidebar-brand" style={{ padding: 0 }}>
                    <div className="sidebar-brand-mark">M</div>
                    <div className="sidebar-brand-text">
                        <strong>MARRC</strong>
                        <span>Community Platform</span>
                    </div>
                </div>

                <div>
                    <h2>One secure place for the association's evidence, donations and contacts.</h2>
                    <p>
                        Built for the Msunduzi Association of Residents, Ratepayers and Civics, with
                        role-based access and a full audit trail behind every action.
                    </p>
                    <ul className="auth-points">
                        <li>Evidence is fingerprinted and verified on upload, with legal-hold protection</li>
                        <li>Donations and Section 18A certificates handled under POPIA</li>
                        <li>Contacts shared across the team with the right level of access</li>
                    </ul>
                </div>

                <small>INSY7315 · Group prototype</small>
            </aside>

            <main className="auth-main">
                <div className="auth-card">
                    <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
                    <p>
                        {isLogin
                            ? 'Log in to continue to the MARRC platform.'
                            : 'New accounts start with view-only access until an admin promotes them.'}
                    </p>

                    <form onSubmit={isLogin ? handleLogin : handleSignUp}>
                        {error && <div className="alert alert-error" role="alert" style={{ margin: 0 }}>{error}</div>}
                        {message && <div className="alert alert-success" role="status" style={{ margin: 0 }}>{message}</div>}

                        <div className="field">
                            <label htmlFor="email">Email</label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="password">Password</label>
                            <input
                                id="password"
                                type="password"
                                autoComplete={isLogin ? 'current-password' : 'new-password'}
                                placeholder="Your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>

                        <button type="submit" className="btn-primary" disabled={submitting}>
                            {submitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
                        </button>
                    </form>

                    <p className="auth-switch">
                        {isLogin ? "Don't have an account? " : 'Already have an account? '}
                        <button type="button" className="btn-link" onClick={toggleMode}>
                            {isLogin ? 'Sign up' : 'Log in'}
                        </button>
                    </p>
                </div>
            </main>
        </div>
    );
}
