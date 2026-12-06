import { createClient } from 'npm:@supabase/supabase-js@^2';
import { corsHeaders } from 'npm:@supabase/supabase-js@^2/cors';

const EVIDENCE_BUCKET = 'evidence';

function projectKey(legacyName: string, keySetName: string): string {
  const legacy = Deno.env.get(legacyName);
  if (legacy) return legacy;
  const keySet = JSON.parse(Deno.env.get(keySetName) ?? '{}');
  return keySet.default ?? Object.values(keySet)[0];
}

function reply(body: Record<string, unknown>, status: number): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

// I got the code structure from MDN Web Docs - SubtleCrypto: digest() method
// Link to website: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest
// Author name: N/A
// Link to author profile: N/A
async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

// I got the code structure from Supabase Docs - CORS (Cross-Origin Resource Sharing) support for Invoking from the browser
// Link to website: https://supabase.com/docs/guides/functions/cors
// Author name: N/A
// Link to author profile: N/A
// I got the code structure from Supabase Docs - Securing Edge Functions
// Link to website: https://supabase.com/docs/guides/functions/auth
// Author name: N/A
// Link to author profile: N/A
// I got the code structure from Supabase Docs - JavaScript: Download a file
// Link to website: https://supabase.com/docs/reference/javascript/storage-from-download
// Author name: N/A
// Link to author profile: N/A
export default {
  fetch: async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') {
      return Response.json({ ok: true }, { headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return reply({ error: 'Method not allowed' }, 405);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return reply({ error: 'Missing Authorization header' }, 401);
    }

    let documentId: unknown;
    try {
      ({ document_id: documentId } = await req.json());
    } catch {
      return reply({ error: 'Body must be JSON' }, 400);
    }

    if (typeof documentId !== 'string' || documentId.length === 0) {
      return reply({ error: 'document_id is required' }, 400);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;

    const asCaller = createClient(supabaseUrl, projectKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
      global: { headers: { Authorization: authHeader } },
    });

    const visible = await asCaller
      .from('documents')
      .select('id')
      .eq('id', documentId)
      .maybeSingle();

    if (visible.error) {
      return reply({ error: visible.error.message }, 400);
    }
    if (!visible.data) {
      return reply({ error: 'Document not found' }, 404);
    }

    const admin = createClient(supabaseUrl, projectKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'));

    const row = await admin
      .from('documents')
      .select('id, sha256, storage_path, server_sha256, integrity_status, verified_at')
      .eq('id', documentId)
      .single();

    if (row.error) {
      return reply({ error: row.error.message }, 500);
    }

    const doc = row.data;

    if (doc.integrity_status !== 'pending') {
      return reply(
        {
          document_id: doc.id,
          integrity_status: doc.integrity_status,
          client_sha256: doc.sha256,
          server_sha256: doc.server_sha256,
          verified_at: doc.verified_at,
        },
        doc.integrity_status === 'verified' ? 200 : 409,
      );
    }

    if (!doc.sha256 || !doc.storage_path) {
      return reply({ error: 'Document has no file or client hash to verify' }, 422);
    }

    const download = await admin.storage.from(EVIDENCE_BUCKET).download(doc.storage_path);

    if (download.error) {
      return reply({ error: 'Stored file could not be read' }, 404);
    }

    const serverHash = await sha256Hex(await download.data.arrayBuffer());
    const matches = serverHash === doc.sha256.toLowerCase();
    const status = matches ? 'verified' : 'rejected';
    const verifiedAt = new Date().toISOString();

    const update = await admin
      .from('documents')
      .update({ server_sha256: serverHash, integrity_status: status, verified_at: verifiedAt })
      .eq('id', doc.id);

    if (update.error) {
      return reply({ error: update.error.message }, 500);
    }

    if (!matches) {
      await admin.storage.from(EVIDENCE_BUCKET).remove([doc.storage_path]);
    }

    return reply(
      {
        document_id: doc.id,
        integrity_status: status,
        client_sha256: doc.sha256,
        server_sha256: serverHash,
        verified_at: verifiedAt,
      },
      matches ? 200 : 409,
    );
  },
};
