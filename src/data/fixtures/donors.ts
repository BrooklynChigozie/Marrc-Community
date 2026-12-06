import type { Donor } from '../types';

export const donors: Donor[] = [
  {
    id: 'don-001',
    name: 'Thandiwe Mokoena',
    email: 'thandiwe.mokoena@example.com',
    phone: '071 234 5678',
    anonymised: false,
  },
  {
    id: 'don-002',
    name: 'Cape Legal Trust',
    email: 'giving@capelegaltrust.example.org',
    phone: '021 555 0142',
    anonymised: false,
  },
  {
    id: 'don-003',
    name: 'Anonymous Supporter',
    email: '',
    phone: '',
    anonymised: true,
  },
  {
    id: 'don-004',
    name: 'Johan van der Merwe',
    email: 'johan.vdm@example.com',
    phone: '082 345 6789',
    anonymised: false,
  },
];
