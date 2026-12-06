import type { Interaction } from '../types';

export const interactions: Interaction[] = [
  {
    id: 'int-001',
    contact_id: 'con-001',
    type: 'meeting',
    notes: 'Discussed community meeting logistics for the Claremont eviction matter.',
    occurred_at: '2026-06-10',
    logged_by: 'usr-002',
  },
  {
    id: 'int-002',
    contact_id: 'con-002',
    type: 'call',
    notes: 'Followed up on the municipal water access appeal timeline.',
    occurred_at: '2026-07-15',
    logged_by: 'usr-002',
  },
  {
    id: 'int-003',
    contact_id: 'con-003',
    type: 'email',
    notes: 'Shared the draft affidavit for review ahead of the tribunal filing.',
    occurred_at: '2026-08-02',
    logged_by: 'usr-001',
  },
  {
    id: 'int-004',
    contact_id: 'con-004',
    type: 'call',
    notes: 'Background briefing on the Delft school placement dispute for an upcoming feature.',
    occurred_at: '2026-08-20',
    logged_by: 'usr-003',
  },
];
