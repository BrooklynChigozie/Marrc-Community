import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useRole, canWrite, canDelete } from '../lib/useRole';

interface Contact {
    id: string;
    name: string;
    role: string;
    organisation: string;
}

export default function ContactsList() {
    const { role } = useRole();
    const [contacts, setContacts] = useState<Contact[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState('');

    const [newName, setNewName] = useState('');
    const [newRole, setNewRole] = useState('');
    const [newOrganisation, setNewOrganisation] = useState('');

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const [editRole, setEditRole] = useState('');
    const [editOrganisation, setEditOrganisation] = useState('');

    // I got the code structure from Supabase Docs - JavaScript: Fetch data (select)
    // Link to website: https://supabase.com/docs/reference/javascript/select
    // Author name: N/A
    // Link to author profile: N/A
    const fetchContacts = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('contacts')
            .select('id, name, role, organisation')
            .order('name', { ascending: true });

        if (error) setError(error.message);
        else setContacts(data ?? []);
        setLoading(false);
    };

    useEffect(() => {
        fetchContacts();
    }, []);

    // I got the code structure from Supabase Docs - JavaScript: Insert data
    // Link to website: https://supabase.com/docs/reference/javascript/insert
    // Author name: N/A
    // Link to author profile: N/A
    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const { error } = await supabase
            .from('contacts')
            .insert({ name: newName, role: newRole, organisation: newOrganisation });

        if (error) {
            setError(error.message);
            return;
        }

        setNewName('');
        setNewRole('');
        setNewOrganisation('');
        fetchContacts();
    };

    const startEdit = (contact: Contact) => {
        setEditingId(contact.id);
        setEditName(contact.name);
        setEditRole(contact.role);
        setEditOrganisation(contact.organisation);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditName('');
        setEditRole('');
        setEditOrganisation('');
    };

    // I got the code structure from Supabase Docs - JavaScript: Update data
    // Link to website: https://supabase.com/docs/reference/javascript/update
    // Author name: N/A
    // Link to author profile: N/A
    // .select() returns the affected rows; an empty result means RLS refused the
    // update (a blocked UPDATE touches 0 rows without raising an error).
    const handleUpdate = async (id: string) => {
        setError(null);

        const { data, error } = await supabase
            .from('contacts')
            .update({ name: editName, role: editRole, organisation: editOrganisation })
            .eq('id', id)
            .select('id');

        if (error) {
            setError(error.message);
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to edit contacts.');
            return;
        }

        cancelEdit();
        fetchContacts();
    };

    // I got the code structure from Supabase Docs - JavaScript: Delete data
    // Link to website: https://supabase.com/docs/reference/javascript/delete
    // Author name: N/A
    // Link to author profile: N/A
    const handleDelete = async (contact: Contact) => {
        if (!window.confirm(`Delete ${contact.name}? This cannot be undone.`)) return;
        setError(null);

        const { data, error } = await supabase
            .from('contacts')
            .delete()
            .eq('id', contact.id)
            .select('id');

        if (error) {
            setError(error.message);
            return;
        }
        if (!data || data.length === 0) {
            setError('You do not have permission to delete contacts.');
            return;
        }

        fetchContacts();
    };

    const needle = filter.trim().toLowerCase();
    const visible = needle
        ? contacts.filter((c) =>
              [c.name, c.role, c.organisation].some((field) => (field ?? '').toLowerCase().includes(needle)),
          )
        : contacts;

    const staff = canWrite(role);

    // I got the code structure from React Docs - Conditional Rendering
    // Link to website: https://react.dev/learn/conditional-rendering
    // Author name: N/A
    // Link to author profile: N/A
    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>Contacts</h1>
                    <p>The shared directory of community and stakeholder contacts.</p>
                </div>
            </div>

            {error && <div className="alert alert-error" role="alert">{error}</div>}

            {staff ? (
                <section className="card">
                    <div className="card-header">
                        <h2>Add a contact</h2>
                    </div>
                    <form onSubmit={handleAdd}>
                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="c-name">Name</label>
                                <input id="c-name" type="text" placeholder="e.g. Thabo Nkosi" value={newName} onChange={(e) => setNewName(e.target.value)} required />
                            </div>
                            <div className="field">
                                <label htmlFor="c-role">Role</label>
                                <input id="c-role" type="text" placeholder="e.g. Ward councillor" value={newRole} onChange={(e) => setNewRole(e.target.value)} required />
                            </div>
                            <div className="field">
                                <label htmlFor="c-org">Organisation</label>
                                <input id="c-org" type="text" placeholder="e.g. Msunduzi Municipality" value={newOrganisation} onChange={(e) => setNewOrganisation(e.target.value)} required />
                            </div>
                        </div>
                        <div className="form-actions">
                            <button type="submit" className="btn-primary">Add contact</button>
                        </div>
                    </form>
                </section>
            ) : (
                <div className="alert alert-info">You have read-only access to contacts.</div>
            )}

            <section className="card card-flush">
                <div className="card-header">
                    <h2>Directory</h2>
                    <input
                        type="search"
                        aria-label="Filter contacts"
                        placeholder="Filter by name, role or organisation"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        style={{ width: 280, maxWidth: '100%' }}
                    />
                </div>
                {loading ? (
                    <div className="empty">Loading contacts…</div>
                ) : contacts.length === 0 ? (
                    <div className="empty">
                        <strong>No contacts found</strong>
                        {staff ? 'Add the first contact above.' : 'Contacts will appear here once staff add them.'}
                    </div>
                ) : visible.length === 0 ? (
                    <div className="empty">
                        <strong>No matches</strong>
                        Nothing matches "{filter}".
                    </div>
                ) : (
                    <div className="table-wrap" style={{ marginTop: 12 }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Role</th>
                                    <th>Organisation</th>
                                    {staff && <th>Actions</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((contact) => (
                                    <tr key={contact.id}>
                                        {editingId === contact.id ? (
                                            <>
                                                <td className="cell-primary" data-label="Name"><input type="text" aria-label="Name" value={editName} onChange={(e) => setEditName(e.target.value)} /></td>
                                                <td data-label="Role"><input type="text" aria-label="Role" value={editRole} onChange={(e) => setEditRole(e.target.value)} /></td>
                                                <td data-label="Organisation"><input type="text" aria-label="Organisation" value={editOrganisation} onChange={(e) => setEditOrganisation(e.target.value)} /></td>
                                                <td className="cell-actions">
                                                    <div className="row-actions">
                                                        <button type="button" className="btn-sm btn-primary" onClick={() => handleUpdate(contact.id)}>Save</button>
                                                        <button type="button" className="btn-sm" onClick={cancelEdit}>Cancel</button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className="cell-primary" data-label="Name"><span className="cell-title">{contact.name}</span></td>
                                                <td data-label="Role"><span className="badge badge-blue badge-plain">{contact.role}</span></td>
                                                <td data-label="Organisation">{contact.organisation}</td>
                                                {staff && (
                                                    <td className="cell-actions">
                                                        <div className="row-actions">
                                                            <button type="button" className="btn-sm" onClick={() => startEdit(contact)}>Edit</button>
                                                            {canDelete(role) && (
                                                                <button type="button" className="btn-sm btn-danger" onClick={() => handleDelete(contact)}>Delete</button>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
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
