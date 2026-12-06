import type { Donation } from '../types';

export const donations: Donation[] = [
  {
    id: 'dnt-001',
    donor_name: 'Thandiwe Mokoena',
    amount: 500,
    method: 'EFT',
    campaign: 'Winter Legal Aid Drive',
  },
  {
    id: 'dnt-002',
    donor_name: 'Cape Legal Trust',
    amount: 15000,
    method: 'EFT',
    campaign: 'Tenant Rights Programme',
  },
  {
    id: 'dnt-003',
    donor_name: 'Anonymous Supporter',
    amount: 250,
    method: 'Card',
    campaign: 'Winter Legal Aid Drive',
  },
  {
    id: 'dnt-004',
    donor_name: 'Johan van der Merwe',
    amount: 1000,
    method: 'Card',
    campaign: 'General Fund',
  },
  {
    id: 'dnt-005',
    donor_name: 'Thandiwe Mokoena',
    amount: 500,
    method: 'Cash',
    campaign: 'General Fund',
  },
];
