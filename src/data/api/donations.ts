import { createCollection } from '../store';
import { donations as donationsSeed } from '../fixtures/donations';
import type { Donation } from '../types';

const collection = createCollection<Donation>('donations', donationsSeed);

export function getDonations(): Donation[] {
  return collection.getAll();
}

export function getDonation(id: string): Donation | undefined {
  return collection.getById(id);
}

export function addDonation(data: Omit<Donation, 'id'>): Donation {
  return collection.add(data);
}

export function updateDonation(id: string, patch: Partial<Omit<Donation, 'id'>>): Donation | undefined {
  return collection.update(id, patch);
}

export function deleteDonation(id: string): void {
  collection.remove(id);
}
