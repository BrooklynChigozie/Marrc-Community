import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

export type UserRole = 'admin' | 'coordinator' | 'viewer';

interface RoleState {
    role: UserRole | null;
    loading: boolean;
}

export function useRole(): RoleState {
    const [role, setRole] = useState<UserRole | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        async function loadRole(): Promise<void> {
            const auth = await supabase.auth.getUser();
            const userId = auth.data.user?.id;

            if (!userId) {
                if (active) {
                    setRole(null);
                    setLoading(false);
                }
                return;
            }

            const profile = await supabase
                .from('profiles')
                .select('role')
                .eq('id', userId)
                .maybeSingle();

            if (!active) return;
            setRole((profile.data?.role as UserRole | undefined) ?? null);
            setLoading(false);
        }

        loadRole();

        return () => {
            active = false;
        };
    }, []);

    return { role, loading };
}

export function canWrite(role: UserRole | null): boolean {
    return role === 'admin' || role === 'coordinator';
}

export function canDelete(role: UserRole | null): boolean {
    return role === 'admin';
}