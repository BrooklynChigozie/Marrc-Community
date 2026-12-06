import { supabase } from './supabaseClient';

export interface DocumentSearchResult {
    id: string;
    title: string;
    matter_reference: string | null;
    integrity_status: 'pending' | 'verified';
    rank: number;
    snippet: string;
}

export interface SnippetPart {
    text: string;
    match: boolean;
}

// I got the code structure from Supabase Docs - JavaScript: Call a Postgres function
// Link to website: https://supabase.com/docs/reference/javascript/rpc
// Author name: N/A
// Link to author profile: N/A
export async function searchDocuments(query: string): Promise<DocumentSearchResult[]> {
    const q = query.trim();
    if (!q) return [];

    const { data, error } = await supabase.rpc('search_documents', { q });
    if (error) throw error;
    return (data ?? []) as DocumentSearchResult[];
}

export function splitSnippet(snippet: string): SnippetPart[] {
    return snippet
        .split(/(«[^»]*»)/)
        .filter((part) => part.length > 0)
        .map((part) =>
            part.startsWith('«') && part.endsWith('»')
                ? { text: part.slice(1, -1), match: true }
                : { text: part, match: false },
        );
}
