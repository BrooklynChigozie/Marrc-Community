import { useEffect, useState } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { useRole, canWrite, canDelete } from '../lib/useRole';
import { searchDocuments, splitSnippet } from '../lib/searchDocuments';
import type { DocumentSearchResult } from '../lib/searchDocuments';
import { formatDate, triggerDownload } from '../lib/format';

type IntegrityStatus = 'pending' | 'verified' | 'rejected';

interface DocumentRow {
    id: string;
    title: string;
    matter_reference: string;
    sha256: string | null;
    storage_path: string | null;
    integrity_status: IntegrityStatus;
    legal_hold: boolean;
    created_at: string;
}

interface VerifyResult {
    document_id: string;
    integrity_status: IntegrityStatus;
    client_sha256: string;
    server_sha256: string;
    verified_at: string;
}

const EVIDENCE_BUCKET = 'evidence';

const STATUS_LABEL: Record<IntegrityStatus, string> = {
    pending: 'Pending',
    verified: 'Verified',
    rejected: 'Rejected',
};

const STATUS_TONE: Record<IntegrityStatus, string> = {
    pending: 'badge-amber',
    verified: 'badge-green',
    rejected: 'badge-red',
};

// Files are stored as "<uuid>-<original name>"; strip the uuid for the download name.
function originalFileName(storagePath: string): string {
    return storagePath.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i, '');
}

// I got the code structure from Supabase Docs - JavaScript: Invokes a Supabase Edge Function
// Link to website: https://supabase.com/docs/reference/javascript/functions-invoke
// Author name: N/A
// Link to author profile: N/A
async function verifyEvidence(documentId: string): Promise<VerifyResult | null> {
    const { data, error } = await supabase.functions.invoke<VerifyResult>('verify-evidence', {
        body: { document_id: documentId },
    });
    if (!error) return data;
    if (error instanceof FunctionsHttpError) {
        const body = await error.context.json().catch(() => null);
        if (body?.integrity_status === 'rejected') return body as VerifyResult;
    }
    return null;
}

// I got the code structure from MDN Web Docs - SubtleCrypto: digest() method
// Link to website: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest
// Author name: N/A
// Link to author profile: N/A
async function sha256Hex(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
}

export default function EvidenceList() {
    const { role } = useRole();
    const privileged = canWrite(role); // staff: may set a matter reference and edit
    const admin = canDelete(role); // admin: may delete and place legal holds

    const [documents, setDocuments] = useState<DocumentRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const [newTitle, setNewTitle] = useState('');
    const [newMatterRef, setNewMatterRef] = useState('');
    const [newFile, setNewFile] = useState<File | null>(null);
    const [fileInputKey, setFileInputKey] = useState(0);
    const [uploading, setUploading] = useState(false);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editMatterRef, setEditMatterRef] = useState('');

    const [busyId, setBusyId] = useState<string | null>(null);

    const [searchText, setSearchText] = useState('');
    const [searching, setSearching] = useState(false);
    const [searchResults, setSearchResults] = useState<DocumentSearchResult[] | null>(null);

    // I got the code structure from Supabase Docs - JavaScript: Fetch data (select)
    // Link to website: https://supabase.com/docs/reference/javascript/select
    // Author name: N/A
    // Link to author profile: N/A
    async function fetchDocuments(): Promise<void> {
        setLoading(true);
        const { data, error } = await supabase
            .from('documents')
            .select('id, title, matter_reference, sha256, storage_path, integrity_status, legal_hold, created_at')
            .order('created_at', { ascending: false });

        // RLS returns all rows for staff, or only the member's own submissions.
        if (error) setError(error.message);
        else setDocuments(data ?? []);
        setLoading(false);
    }

    useEffect(() => {
        fetchDocuments();
    }, []);

    // I got the code structure from Supabase Docs - JavaScript: Upload a file (storage)
    // Link to website: https://supabase.com/docs/reference/javascript/storage-from-upload
    // Author name: N/A
    // Link to author profile: N/A
    async function handleAdd(e: React.FormEvent): Promise<void> {
        e.preventDefault();
        setError(null);
        setNotice(null);

        if (!newFile) {
            setError('Please choose a file to upload.');
            return;
        }

        setUploading(true);
        try {
            const hash = await sha256Hex(newFile);
            const { extractText } = await import('../lib/extractText');
            const ocrText = await extractText(newFile);
            const objectPath = `${crypto.randomUUID()}-${newFile.name}`;

            const upload = await supabase.storage.from(EVIDENCE_BUCKET).upload(objectPath, newFile);
            if (upload.error) {
                setError(upload.error.message);
                return;
            }

            // Omit matter_reference when blank so the database default assigns one
            // (MARRC-YYYY-#####). Viewers never send it; staff may set their own.
            const payload: Record<string, unknown> = {
                title: newTitle,
                sha256: hash,
                storage_path: upload.data.path,
                ocr_text: ocrText,
            };
            if (newMatterRef.trim()) {
                payload.matter_reference = newMatterRef.trim();
            }

            const insert = await supabase.from('documents').insert(payload).select('id').single();

            if (insert.error) {
                await supabase.storage.from(EVIDENCE_BUCKET).remove([objectPath]);
                setError(insert.error.message);
                return;
            }

            const result = await verifyEvidence(insert.data.id);

            if (!result) {
                setNotice('Submitted. The server could not verify the file yet; it is marked Pending. Use "Verify now" to retry.');
            } else if (result.integrity_status === 'rejected') {
                setError('Upload rejected: the stored file did not match the fingerprint taken in your browser, so it was removed.');
            } else {
                setNotice('Evidence submitted and verified.');
            }

            setNewTitle('');
            setNewMatterRef('');
            setNewFile(null);
            setFileInputKey((key) => key + 1); // clears the file picker so a second upload works
            fetchDocuments();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Something went wrong while uploading.');
        } finally {
            setUploading(false);
        }
    }

    // Re-runs the server-side check for a document still marked Pending.
    async function handleVerify(doc: DocumentRow): Promise<void> {
        setError(null);
        setNotice(null);
        setBusyId(doc.id);
        const result = await verifyEvidence(doc.id);
        setBusyId(null);

        if (!result) {
            setError('The server could not verify this file. Try again in a moment.');
        } else if (result.integrity_status === 'rejected') {
            setError('Verification failed: the stored file does not match its original fingerprint.');
        } else {
            setNotice(`"${doc.title}" verified.`);
        }
        fetchDocuments();
    }

    function startEdit(doc: DocumentRow): void {
        setEditingId(doc.id);
        setEditTitle(doc.title);
        setEditMatterRef(doc.matter_reference);
    }

    function cancelEdit(): void {
        setEditingId(null);
        setEditTitle('');
        setEditMatterRef('');
    }

    // I got the code structure from Supabase Docs - JavaScript: Update data
    // Link to website: https://supabase.com/docs/reference/javascript/update
    // Author name: N/A
    // Link to author profile: N/A
    async function handleUpdate(id: string): Promise<void> {
        setError(null);
        setNotice(null);

        const { data, error } = await supabase
            .from('documents')
            .update({ title: editTitle, matter_reference: editMatterRef })
            .eq('id', id)
            .select('id');

        if (error) {
            setError(error.message);
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to edit documents.');
            return;
        }

        cancelEdit();
        fetchDocuments();
    }

    // Legal hold: while on, the database refuses to delete the document for everyone.
    async function handleToggleHold(doc: DocumentRow): Promise<void> {
        setError(null);
        setNotice(null);
        setBusyId(doc.id);

        const { data, error } = await supabase
            .from('documents')
            .update({ legal_hold: !doc.legal_hold })
            .eq('id', doc.id)
            .select('id');

        setBusyId(null);

        if (error) {
            setError(error.message);
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to change legal holds.');
            return;
        }

        setNotice(doc.legal_hold ? `Legal hold released on "${doc.title}".` : `"${doc.title}" is now under legal hold.`);
        fetchDocuments();
    }

    // I got the code structure from Supabase Docs - JavaScript: Delete data
    // Link to website: https://supabase.com/docs/reference/javascript/delete
    // Author name: N/A
    // Link to author profile: N/A
    async function handleDelete(doc: DocumentRow): Promise<void> {
        if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
        setError(null);
        setNotice(null);

        const { data, error } = await supabase.from('documents').delete().eq('id', doc.id).select('id');

        if (error) {
            setError(error.message); // surfaces the legal-hold message when protected
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to delete documents.');
            return;
        }

        if (doc.storage_path) {
            await supabase.storage.from(EVIDENCE_BUCKET).remove([doc.storage_path]);
        }

        setSearchResults(null);
        fetchDocuments();
    }

    // I got the code structure from Supabase Docs - JavaScript: Create a signed URL (storage)
    // Link to website: https://supabase.com/docs/reference/javascript/storage-from-createsignedurl
    // Author name: N/A
    // Link to author profile: N/A
    async function handleDownload(doc: DocumentRow): Promise<void> {
        if (!doc.storage_path) return;
        setError(null);

        const { data, error } = await supabase.storage
            .from(EVIDENCE_BUCKET)
            .createSignedUrl(doc.storage_path, 60, { download: originalFileName(doc.storage_path) });

        if (error) {
            setError('You do not have access to download this file.');
            return;
        }

        triggerDownload(data.signedUrl);
    }

    async function handleSearch(e: React.FormEvent): Promise<void> {
        e.preventDefault();
        setError(null);
        if (!searchText.trim()) {
            setSearchResults(null);
            return;
        }

        setSearching(true);
        try {
            setSearchResults(await searchDocuments(searchText));
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Search failed.');
        } finally {
            setSearching(false);
        }
    }

    function clearSearch(): void {
        setSearchText('');
        setSearchResults(null);
    }

    // I got the code structure from React Docs - Conditional Rendering
    // Link to website: https://react.dev/learn/conditional-rendering
    // Author name: N/A
    // Link to author profile: N/A
    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Evidence repository</h1>
                    <p>Every file is fingerprinted in your browser, then re-checked by the server.</p>
                </div>
            </div>

            {notice && <div className="alert alert-success" role="status">{notice}</div>}
            {error && <div className="alert alert-error" role="alert">{error}</div>}

            <section className="card">
                <div className="card-header">
                    <h2>Submit a document</h2>
                </div>
                <form onSubmit={handleAdd}>
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="ev-title">Title</label>
                            <input id="ev-title" type="text" placeholder="e.g. Water-billing complaint letter" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
                        </div>
                        {privileged && (
                            <div className="field">
                                <label htmlFor="ev-ref">Matter reference (optional)</label>
                                <input id="ev-ref" type="text" placeholder="Auto-assigned if left blank" value={newMatterRef} onChange={(e) => setNewMatterRef(e.target.value)} />
                            </div>
                        )}
                        <div className="field">
                            <label htmlFor="ev-file">File</label>
                            <input id="ev-file" key={fileInputKey} type="file" onChange={(e) => setNewFile(e.target.files?.[0] ?? null)} required />
                        </div>
                    </div>
                    {!privileged && (
                        <p className="alert alert-info" style={{ margin: '16px 0 0' }}>
                            A matter reference will be assigned to your submission automatically.
                        </p>
                    )}
                    <div className="form-actions">
                        <button type="submit" className="btn-primary" disabled={uploading}>
                            {uploading ? 'Fingerprinting and uploading…' : 'Submit document'}
                        </button>
                        {uploading && <span style={{ color: 'var(--ink-400)', fontSize: 13 }}>Reading text from scans can take a moment.</span>}
                    </div>
                </form>
            </section>

            <section className="card card-flush">
                <div className="card-header">
                    <h2>Search evidence</h2>
                    <p>Searches titles, matter references and text read from uploaded files.</p>
                </div>
                <form onSubmit={handleSearch} className="searchbar" style={{ padding: '14px 24px 18px' }}>
                    <input
                        type="search"
                        aria-label="Search evidence"
                        placeholder="Search by keyword"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                    />
                    <button type="submit" className="btn-primary" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
                    {(searchResults !== null || searchText) && (
                        <button type="button" onClick={clearSearch}>Clear</button>
                    )}
                </form>

                {searchResults !== null && (
                    searchResults.length === 0 ? (
                        <div className="empty" style={{ borderTop: '1px solid var(--border)' }}>
                            <strong>No matches</strong>
                            Try different keywords.
                        </div>
                    ) : (
                        searchResults.map((hit) => {
                            const match = documents.find((d) => d.id === hit.id);
                            return (
                                <div className="search-hit" key={hit.id}>
                                    <div className="search-hit-head">
                                        <strong>{hit.title}</strong>
                                        {hit.matter_reference && <span className="badge badge-blue badge-plain">{hit.matter_reference}</span>}
                                        <span className={`badge ${STATUS_TONE[hit.integrity_status]}`}>{STATUS_LABEL[hit.integrity_status]}</span>
                                        {match?.storage_path && (
                                            <button type="button" className="btn-sm" style={{ marginLeft: 'auto' }} onClick={() => handleDownload(match)}>
                                                Download
                                            </button>
                                        )}
                                    </div>
                                    {hit.snippet && (
                                        <p>
                                            {splitSnippet(hit.snippet).map((part, index) =>
                                                part.match ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>,
                                            )}
                                        </p>
                                    )}
                                </div>
                            );
                        })
                    )
                )}
            </section>

            <section className="card card-flush">
                <div className="card-header">
                    <h2>All documents</h2>
                    <p>{documents.length} {documents.length === 1 ? 'document' : 'documents'}</p>
                </div>
                {loading ? (
                    <div className="empty">Loading documents…</div>
                ) : documents.length === 0 ? (
                    <div className="empty">
                        <strong>No documents found</strong>
                        Submit your first document above.
                    </div>
                ) : (
                    <div className="table-wrap" style={{ marginTop: 12 }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Document</th>
                                    <th>Matter reference</th>
                                    <th>Fingerprint (SHA-256)</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {documents.map((doc) => (
                                    <tr key={doc.id}>
                                        {editingId === doc.id ? (
                                            <>
                                                <td className="cell-primary" data-label="Title"><input type="text" aria-label="Title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} /></td>
                                                <td data-label="Matter reference"><input type="text" aria-label="Matter reference" value={editMatterRef} onChange={(e) => setEditMatterRef(e.target.value)} /></td>
                                                <td data-label="Fingerprint">—</td>
                                                <td data-label="Status"><span className={`badge ${STATUS_TONE[doc.integrity_status]}`}>{STATUS_LABEL[doc.integrity_status]}</span></td>
                                                <td className="cell-actions">
                                                    <div className="row-actions">
                                                        <button type="button" className="btn-sm btn-primary" onClick={() => handleUpdate(doc.id)}>Save</button>
                                                        <button type="button" className="btn-sm" onClick={cancelEdit}>Cancel</button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className="cell-primary" data-label="Document">
                                                    <span className="cell-title">{doc.title}</span>
                                                    <span className="cell-sub">Added {formatDate(doc.created_at)}</span>
                                                </td>
                                                <td data-label="Matter reference"><span className="badge badge-blue badge-plain">{doc.matter_reference}</span></td>
                                                <td data-label="Fingerprint"><span className="hash" title={doc.sha256 ?? undefined}>{doc.sha256 ? `${doc.sha256.slice(0, 12)}…` : '—'}</span></td>
                                                <td data-label="Status">
                                                    <span className="badge-group">
                                                        <span className={`badge ${STATUS_TONE[doc.integrity_status]}`}>{STATUS_LABEL[doc.integrity_status]}</span>
                                                        {doc.legal_hold && <span className="badge badge-red">Legal hold</span>}
                                                    </span>
                                                    </td>
                                                <td className="cell-actions">
                                                    <div className="row-actions">
                                                        <button
                                                            type="button"
                                                            className="btn-sm"
                                                            onClick={() => handleDownload(doc)}
                                                            disabled={!doc.storage_path || doc.integrity_status === 'rejected'}
                                                        >
                                                            Download
                                                        </button>
                                                        {doc.integrity_status === 'pending' && doc.storage_path && (
                                                            <button type="button" className="btn-sm" onClick={() => handleVerify(doc)} disabled={busyId === doc.id}>
                                                                {busyId === doc.id ? 'Verifying…' : 'Verify now'}
                                                            </button>
                                                        )}
                                                        {privileged && (
                                                            <button type="button" className="btn-sm" onClick={() => startEdit(doc)}>Edit</button>
                                                        )}
                                                        {admin && (
                                                            <>
                                                                <button type="button" className="btn-sm" onClick={() => handleToggleHold(doc)} disabled={busyId === doc.id}>
                                                                    {doc.legal_hold ? 'Release hold' : 'Place hold'}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn-sm btn-danger"
                                                                    onClick={() => handleDelete(doc)}
                                                                    disabled={doc.legal_hold}
                                                                    title={doc.legal_hold ? 'Release the legal hold before deleting' : undefined}
                                                                >
                                                                    Delete
                                                                </button>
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
