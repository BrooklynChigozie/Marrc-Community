import type { User } from '../types';

export const users: User[] = [
  {
    id: 'usr-001',
    email: 'zanele.nkosi@marrc.example.org',
    display_name: 'Zanele Nkosi',
    role_id: 'rol-admin',
  },
  {
    id: 'usr-002',
    email: 'sipho.dlamini@marrc.example.org',
    display_name: 'Sipho Dlamini',
    role_id: 'rol-rra',
  },
  {
    id: 'usr-003',
    email: 'aisha.patel@marrc.example.org',
    display_name: 'Aisha Patel',
    role_id: 'rol-manco',
  },
  {
    id: 'usr-004',
    email: 'lerato.khumalo@marrc.example.org',
    display_name: 'Lerato Khumalo',
    role_id: 'rol-viewer',
  },
];
