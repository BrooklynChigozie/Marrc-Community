import type { Task } from '../types';

export const tasks: Task[] = [
  {
    id: 'tsk-001',
    title: 'File tribunal affidavit',
    matter_id: 'mat-003',
    contact_id: null,
    assigned_to: 'usr-001',
    due_date: '2026-09-30',
    status: 'in_progress',
  },
  {
    id: 'tsk-002',
    title: 'Confirm community meeting venue',
    matter_id: 'mat-001',
    contact_id: 'con-001',
    assigned_to: 'usr-002',
    due_date: '2026-10-02',
    status: 'open',
  },
  {
    id: 'tsk-003',
    title: 'Send Section 18A receipt to donor',
    matter_id: null,
    contact_id: null,
    assigned_to: 'usr-003',
    due_date: '2026-10-05',
    status: 'open',
  },
  {
    id: 'tsk-004',
    title: 'Follow up with journalist post-interview',
    matter_id: 'mat-004',
    contact_id: 'con-004',
    assigned_to: 'usr-003',
    due_date: '2026-09-28',
    status: 'done',
  },
];
